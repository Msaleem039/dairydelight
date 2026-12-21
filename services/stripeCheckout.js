import Stripe from "stripe";
import orderModel from "../models/orderModel.js";
import { eurosToCents } from "../lib/rules.js";
import { applyPaymentEvent } from "./store.js";

const ALLOWED_ORIGINS = new Set([
  "http://localhost:3000",
  "http://localhost:3001",
  "https://omasalahub.com",
  "https://www.omasalahub.com",
  "https://tasteoflahoremasala.com",
  "https://www.tasteoflahoremasala.com",
]);

export function stripeClient() {
  const key = String(process.env.stripe_secret || process.env.STRIPE_SECRET_KEY || "").trim();
  if (!key) return null;
  return new Stripe(key);
}

export function frontendOrigin(req) {
  const origin = String(req?.headers?.origin || "").replace(/\/$/, "");
  if (ALLOWED_ORIGINS.has(origin) || /^http:\/\/localhost:\d+$/.test(origin)) return origin;
  return String(process.env.FRONTEND_URL || "https://tasteoflahoremasala.com").replace(/\/$/, "");
}

export async function createOrderCheckout(order, origin) {
  const stripe = stripeClient();
  if (!stripe) return { ok: false, code: "stripe_unavailable" };
  const doc = await orderModel.findOne({ reference: order.id });
  if (!doc) return { ok: false, code: "not_found" };
  if (doc.paymentMethod !== "online") return { ok: false, code: "generic" };
  if (doc.paymentStatus === "paid") return { ok: true, paid: true, url: null };

  if (doc.stripeSessionId) {
    try {
      const existing = await stripe.checkout.sessions.retrieve(doc.stripeSessionId);
      if (existing.payment_status === "paid") {
        await applyPaymentEvent({
          id: existing.id,
          type: "paid",
          orderId: order.id,
          amountCents: existing.amount_total,
        });
        return { ok: true, paid: true, url: null };
      }
      if (existing.status === "open" && existing.url) {
        return { ok: true, paid: false, url: existing.url, sessionId: existing.id };
      }
    } catch (error) {
      console.log(error.message);
    }
  }

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    currency: "eur",
    adaptive_pricing: { enabled: false },
    client_reference_id: order.id,
    customer_email: order.customer?.email || undefined,
    metadata: { orderId: order.id },
    payment_intent_data: { metadata: { orderId: order.id } },
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "eur",
          unit_amount: eurosToCents(order.total),
          product_data: { name: `Taste of Lahore Masala ${order.id}` },
        },
      },
    ],
    success_url: `${origin}/track-order?id=${encodeURIComponent(order.id)}&placed=1&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/track-order?id=${encodeURIComponent(order.id)}&placed=1&cancelled=1`,
  });

  doc.stripeSessionId = session.id;
  await doc.save();
  return { ok: true, paid: false, url: session.url, sessionId: session.id };
}

export async function confirmCheckoutSession(orderId, sessionId) {
  const stripe = stripeClient();
  if (!stripe) return { ok: false, code: "stripe_unavailable" };
  if (!orderId || !sessionId) return { ok: false, code: "generic" };
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  const sessionOrderId = session.metadata?.orderId || session.client_reference_id;
  if (sessionOrderId !== orderId) return { ok: false, code: "forbidden" };
  if (session.payment_status !== "paid") return { ok: false, code: "payment_locked" };
  return applyPaymentEvent({
    id: session.id,
    type: "paid",
    orderId,
    amountCents: session.amount_total,
  });
}
