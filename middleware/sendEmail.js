import nodemailer from "nodemailer";
import ejs from "ejs";
import path from "path";
import { promises as fs } from "fs";
import { fileURLToPath } from "url";

export const SHOP_EMAIL = (process.env.ORDER_NOTIFY_EMAIL || "tasteoflahoremasala59@gmail.com").trim().toLowerCase();

const sendEmail = async (options) => {
  const user = (process.env.SMTP_USER || SHOP_EMAIL).trim();
  const pass = process.env.SMTP_PASS;
  if (!pass) {
    throw new Error("SMTP_PASS is not set. Gmail needs an app password before mail can be sent.");
  }

  const port = Number(process.env.SMTP_PORT || 465);
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  let html = "";
  if (typeof options.templatePath === "string" && options.templatePath.trim() !== "") {
    const __filename = fileURLToPath(import.meta.url);
    const currentDirectory = path.dirname(__filename);
    const filePath = path.join(currentDirectory, "../template/email", options.templatePath);
    const template = await fs.readFile(filePath, "utf-8");
    html = ejs.render(template, options.templateData || {});
  }

  await transporter.sendMail({
    from: `"Taste of Lahore Masala" <${user}>`,
    to: options.email,
    replyTo: options.replyTo,
    subject: options.subject,
    html,
    attachments: options.attachments,
  });
  console.log("Email sent to", options.email);
};

export default sendEmail;
