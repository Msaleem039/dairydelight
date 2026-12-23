import Stripe from "stripe";
import orderModel from "../models/orderModel.js";
import userModel from "../models/userModel.js";
import sendEmail, { SHOP_EMAIL } from "../middleware/sendEmail.js";
import { readToken } from "../middleware/auth.js";
import {
  applyPaymentEvent,
  deleteCoupon,
  listCoupons,
  deleteOrderAdmin,
  ordersForAdmin,
  ordersForUser,
  orderForViewer,
  placeOrder as placeRestaurantOrder,
  quoteCart,
  saveCoupon,
  updateOrderAdmin,
} from "../services/store.js";
import { confirmCheckoutSession, createOrderCheckout, frontendOrigin } from "../services/stripeCheckout.js";

function fail(res, code, status = 400, extra = {}) {
  return res.status(status).json({ success: false, error: code, message: code, ...extra });
}

function publicQuote(quote) {
  const { _built, ...rest } = quote;
  return rest;
}

const placeOrder = async (req, res) => {
  try {
    if (Array.isArray(req.body.lines)) {
      const result = await placeRestaurantOrder({
        lines: req.body.lines,
        service: req.body.service,
        couponCode: req.body.couponCode,
        scheduled: req.body.scheduled,
        userId: readToken(req),
        idempotencyKey: req.body.idempotencyKey,
        expectedTotalCents: Number(req.body.expectedTotalCents),
        paymentMethod: req.body.paymentMethod,
        customer: req.body.customer ?? {},
      });
      if (!result.ok) {
        const extra = result.quote ? { quote: publicQuote(result.quote) } : {};
        return fail(res, result.code, result.code === "forbidden" ? 403 : 400, extra);
      }
      if (!result.replayed) notifyShop(result.order).catch((error) => console.error("Order email failed:", error.message));
      let checkoutUrl = null;
      if (result.order.paymentMethod === "online" && result.order.paymentStatus !== "paid") {
        try {
          const checkout = await createOrderCheckout(result.order, frontendOrigin(req));
          if (!checkout.ok || !checkout.url) {
            return fail(res, checkout.code || "stripe_unavailable", 502, {
              orderId: result.order.id,
              order: result.order,
            });
          }
          checkoutUrl = checkout.url;
        } catch (error) {
          console.log("Stripe checkout error:", error.message);
          return fail(res, "stripe_unavailable", 502, {
            orderId: result.order.id,
            order: result.order,
          });
        }
      }
      return res.status(result.replayed ? 200 : 201).json({
        success: true,
        message: "Order placed",
        orderId: result.order.id,
        order: result.order,
        checkoutUrl,
        replayed: result.replayed,
      });
    }

    if (!req.body.items || !Array.isArray(req.body.items) || req.body.items.length === 0) {
      return fail(res, "empty");
    }
    if (!req.body.amount || typeof req.body.amount !== "number") {
      return fail(res, "generic", 400, { message: "Amount is required and must be a number" });
    }
    if (!req.body.address || typeof req.body.address !== "object") {
      return fail(res, "address");
    }
    const newOrder = new orderModel({
      userId: req.body.userId || null,
      items: req.body.items,
      amount: req.body.amount,
      address: req.body.address,
      status: "pending",
      payment: false,
      paymentStatus: "unpaid",
      paymentMethod: "cod",
    });
    await newOrder.save();
    if (req.body.userId) {
      await userModel.findByIdAndUpdate(req.body.userId, { cartData: {} }).catch(() => {});
    }
    const address = req.body.address;
    notifyShop({
      id: String(newOrder._id),
      status: newOrder.status,
      createdAt: new Date().toISOString(),
      paymentMethod: "cod",
      customer: {
        name: address.name || "Guest",
        phone: address.phone || "",
        email: address.email || "",
        address: address.address || address.street || "",
        note: address.note || "",
      },
      items: newOrder.items,
      total: newOrder.amount,
    }).catch((error) => console.error("Order email failed:", error.message));
    return res.json({ success: true, message: "Order placed successfully (Cash on Delivery)", orderId: newOrder._id });
  } catch (error) {
    console.log("Place Order Error:", error);
    return fail(res, "generic");
  }
};

function customerEmail(order) {
  return String(order.customer?.email || order.address?.email || "").trim().toLowerCase();
}

async function notifyShop(order) {
  const sender = customerEmail(order);
  if (sender && sender === SHOP_EMAIL) return;
  const customer = order.customer || {};
  await sendEmail({
    email: SHOP_EMAIL,
    replyTo: sender || undefined,
    subject: `New Order Received - Order #${order.id}`,
    templatePath: "order-notification.ejs",
    templateData: {
      orderId: order.id,
      status: order.status,
      orderDate: order.createdAt,
      userId: customer.name || "Guest",
      items: order.items || [],
      amount: Number(order.total || 0),
      subtotal: Number(order.subtotal || 0),
      discount: Number(order.discount || 0),
      paymentMethod: order.paymentMethod === "online" ? "Online payment" : "Cash on delivery",
      address: {
        name: customer.name || "",
        email: customer.email || "",
        phone: customer.phone || "",
        street: customer.address || "",
        note: customer.note || "",
      },
    },
  });
}

const quoteOrder = async (req, res) => {
  if (!Array.isArray(req.body?.lines)) return fail(res, "generic");
  const quote = await quoteCart({
    lines: req.body.lines,
    service: req.body.service,
    couponCode: req.body.couponCode,
    scheduled: req.body.scheduled,
    userId: readToken(req),
    phone: req.body.phone || req.body.customer?.phone || "",
  });
  return res.json({ success: true, ...publicQuote(quote) });
};

const verifyOrder = async (req, res) => {
  try {
    const orderId = String(req.body.orderId || req.body.id || "").trim();
    const sessionId = String(req.body.sessionId || "").trim();
    const order = await orderForViewer(orderId, {
      userId: readToken(req),
      token: req.headers["x-order-token"] || "",
      phone: req.body.phone || "",
      admin: false,
    });
    if (!order) return fail(res, "not_found", 404);
    const result = await confirmCheckoutSession(orderId, sessionId);
    if (!result.ok) return fail(res, result.code, result.code === "not_found" ? 404 : 400);
    const paidOrder = await orderForViewer(orderId, {
      userId: readToken(req),
      token: req.headers["x-order-token"] || "",
      phone: req.body.phone || "",
      admin: false,
    });
    return res.json({ success: true, order: paidOrder, duplicate: Boolean(result.duplicate) });
  } catch (error) {
    console.log("Stripe verify error:", error.message);
    return fail(res, "generic");
  }
};

const payOrder = async (req, res) => {
  try {
    const orderId = String(req.body.orderId || req.body.id || "").trim();
    const order = await orderForViewer(orderId, {
      userId: readToken(req),
      token: req.headers["x-order-token"] || "",
      phone: req.body.phone || "",
      admin: false,
    });
    if (!order) return fail(res, "not_found", 404);
    if (order.paymentMethod !== "online") return fail(res, "generic");
    if (order.paymentStatus === "paid") return res.json({ success: true, order, checkoutUrl: null });
    const checkout = await createOrderCheckout(order, frontendOrigin(req));
    if (!checkout.ok) return fail(res, checkout.code || "stripe_unavailable", 502);
    return res.json({ success: true, order, checkoutUrl: checkout.url, paid: Boolean(checkout.paid) });
  } catch (error) {
    console.log("Stripe pay error:", error.message);
    return fail(res, "stripe_unavailable", 502);
  }
};

const userOrders = async (req, res) => {
  try {
    const orders = await ordersForUser(req.body.userId);
    return res.json({ success: true, data: orders, orders });
  } catch (error) {
    console.log(error);
    return fail(res, "generic");
  }
};

const listOrders = async (req, res) => {
  try {
    const orders = await ordersForAdmin();
    const status = req.query.status ?? "pending";
    const data = status === "all" ? orders : orders.filter((order) => order.status === status);
    return res.json({ success: true, data, orders: data });
  } catch (error) {
    console.log(error);
    return fail(res, "generic");
  }
};

const updateStatus = async (req, res) => {
  try {
    const id = req.params.id || req.body.orderId;
    const result = await updateOrderAdmin(id, {
      status: req.body.status,
      fulfillment: req.body.fulfillment,
      payment: req.body.payment,
    });
    if (!result.ok) return fail(res, result.code, result.code === "not_found" ? 404 : 400);
    return res.json({ success: true, message: "Status Updated Successfully", order: result.order });
  } catch (error) {
    console.log(error);
    return fail(res, "generic");
  }
};

const removeOrder = async (req, res) => {
  try {
    const id = req.params.id || req.body.orderId;
    const result = await deleteOrderAdmin(id);
    if (!result.ok) return fail(res, result.code, result.code === "not_found" ? 404 : 400);
    return res.json({ success: true, message: "Order removed" });
  } catch (error) {
    console.log(error);
    return fail(res, "generic");
  }
};

const listDeliveredOrders = async (req, res) => {
  try {
    const orders = (await ordersForAdmin()).filter((order) => order.status !== "pending");
    return res.json({ success: true, data: orders, orders });
  } catch (error) {
    console.log(error);
    return fail(res, "generic");
  }
};

const trackOrder = async (req, res) => {
  const order = await orderForViewer(req.params.id, {
    userId: readToken(req),
    token: req.headers["x-order-token"] || "",
    phone: req.query.phone || "",
    admin: false,
  });
  if (!order) return fail(res, "not_found", 404);
  return res.json({ success: true, order });
};

const coupons = async (req, res) => {
  return res.json({ success: true, coupons: await listCoupons() });
};

const saveCouponRoute = async (req, res) => {
  const result = await saveCoupon(req.body ?? {});
  if (!result.ok) return fail(res, result.code);
  return res.json({ success: true, coupons: result.coupons });
};

const removeCoupon = async (req, res) => {
  await deleteCoupon(req.params.code);
  return res.json({ success: true });
};

const webhook = async (req, res) => {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return res.status(503).json({ success: false, error: "generic" });
  const stripe = new Stripe(String(process.env.stripe_secret || process.env.STRIPE_SECRET_KEY || "sk_test_unconfigured").trim());
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.rawBody, req.headers["stripe-signature"], secret);
  } catch (error) {
    console.log(error.message);
    return fail(res, "generic");
  }
  const object = event.data?.object ?? {};
  const orderId = object.metadata?.orderId || object.client_reference_id;
  const amount = object.amount_total ?? object.amount_received ?? object.amount;
  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded" || event.type === "payment_intent.succeeded") {
    if (event.type.startsWith("checkout.session.") && object.payment_status && object.payment_status !== "paid") {
      return res.json({ received: true, ignored: true });
    }
    const result = await applyPaymentEvent({ id: event.id, type: "paid", orderId, amountCents: amount });
    if (!result.ok) return fail(res, result.code);
    return res.json({ received: true, duplicate: Boolean(result.duplicate) });
  }
  if (event.type === "checkout.session.expired" || event.type === "checkout.session.async_payment_failed") {
    await applyPaymentEvent({ id: event.id, type: "failed", orderId });
    return res.json({ received: true });
  }
  if (event.type === "payment_intent.payment_failed") {
    await applyPaymentEvent({ id: event.id, type: "failed", orderId });
    return res.json({ received: true });
  }
  if (event.type === "payment_intent.canceled") {
    await applyPaymentEvent({ id: event.id, type: "cancelled", orderId });
    return res.json({ received: true });
  }
  return res.json({ received: true, ignored: true });
};

export {
  placeOrder,
  quoteOrder,
  verifyOrder,
  payOrder,
  userOrders,
  listOrders,
  updateStatus,
  removeOrder,
  listDeliveredOrders,
  trackOrder,
  coupons,
  saveCouponRoute,
  removeCoupon,
  webhook,
};
