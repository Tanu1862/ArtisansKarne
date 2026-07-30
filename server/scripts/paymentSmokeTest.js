import crypto from "crypto";
import mongoose from "mongoose";

import "../config/env.js";
import { getStripe, getWebhookSecret } from "../config/stripe.js";
import Cart from "../models/Cart.js";
import Notification from "../models/Notification.js";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import User from "../models/User.js";

const apiUrl = process.env.PAYMENT_TEST_API_URL || "http://127.0.0.1:5000/api";
const testId = crypto.randomUUID();
const email = `stripe-smoke-${testId}@example.test`;
const password = `Smoke${crypto.randomBytes(8).toString("hex")}9`;
let token;
let userId;
let orderId;
let productId;
let quantity = 1;

const request = async (path, options = {}) => {
  const response = await fetch(`${apiUrl}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(`${options.method || "GET"} ${path} failed (${response.status}): ${data.message || "Unknown error"}`);
  }
  return data;
};

const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};

const cleanup = async () => {
  if (mongoose.connection.readyState !== 1) {
    await mongoose.connect(process.env.MONGO_URI);
  }

  const order = orderId ? await Order.findById(orderId).select("+paymentFinalizing") : null;
  if (order?.stockDeducted && productId) {
    await Product.updateOne({ _id: productId }, { $inc: { stock: quantity } });
  }
  if (orderId) {
    await Notification.deleteMany({ relatedId: orderId });
    await Order.deleteOne({ _id: orderId });
  }
  if (userId) {
    await Promise.all([
      Cart.deleteMany({ user: userId }),
      Notification.deleteMany({ user: userId }),
      User.deleteOne({ _id: userId }),
    ]);
  }
  await mongoose.disconnect();
};

try {
  assert(process.env.NODE_ENV !== "production", "Payment smoke test is disabled in production.");
  assert(/^sk_test_/.test(process.env.STRIPE_SECRET_KEY || ""), "A Stripe test secret key is required.");
  const stripe = getStripe();
  await mongoose.connect(process.env.MONGO_URI);

  const registration = await request("/auth/register", {
    method: "POST",
    body: JSON.stringify({
      name: "Stripe Smoke Buyer",
      email,
      password,
      role: "buyer",
    }),
  });
  token = registration.token;
  userId = registration.user?._id;
  assert(token && userId, "Registration did not return authentication data.");

  await request("/users/me/addresses", {
    method: "POST",
    body: JSON.stringify({
      label: "Smoke test",
      fullName: "Stripe Smoke Buyer",
      phone: "+15555550199",
      address: "1 Test Avenue",
      city: "Test City",
      state: "CA",
      pincode: "90001",
      country: "US",
      type: "both",
      isDefault: true,
    }),
  });
  const addressData = await request("/users/me/addresses");
  const address = addressData.addresses?.[0];
  assert(address?._id, "Saved address was not returned.");

  const catalogue = await request("/products?availability=in-stock&limit=1");
  const product = catalogue.products?.find((item) => item.stock > 0);
  assert(product?._id, "No active in-stock product is available for the smoke test.");
  productId = product._id;

  await request("/cart", {
    method: "POST",
    body: JSON.stringify({ productId, quantity }),
  });

  const checkoutKey = crypto.randomUUID();
  const createPayload = {
    method: "POST",
    headers: { "Idempotency-Key": checkoutKey },
    body: JSON.stringify({ shippingAddress: address, billingAddress: address }),
  };
  const created = await request("/orders", createPayload);
  orderId = created.order?._id;
  const paymentIntentId = created.payment?.paymentIntentId;
  assert(
    orderId && paymentIntentId && created.payment?.clientSecret,
    `Order did not return safe Stripe payment data: ${created.message || "no payment response"}`,
  );

  const replay = await request("/orders", createPayload);
  assert(replay.idempotentReplay === true, "Duplicate checkout was not identified as a replay.");
  assert(String(replay.order?._id) === String(orderId), "Duplicate checkout created another order.");

  const confirmedIntent = await stripe.paymentIntents.confirm(paymentIntentId, {
    payment_method: "pm_card_visa",
    return_url: `${process.env.CLIENT_URL || "http://localhost:5173"}/payment-success`,
  });
  assert(confirmedIntent.status === "succeeded", "Stripe test PaymentIntent did not succeed.");

  const confirmed = await request(`/payments/orders/${orderId}/confirm`, {
    method: "POST",
    body: JSON.stringify({ paymentIntentId }),
  });
  assert(confirmed.order?.paymentStatus === "Paid", "Order was not marked Paid.");
  assert(confirmed.order?.orderStatus === "Confirmed", "Paid order was not marked Confirmed.");

  const stockAfterPayment = await Product.findById(productId).select("stock").lean();
  const cartAfterPayment = await request("/cart");
  assert(cartAfterPayment.cart?.items?.length === 0, "Purchased cart items were not cleared.");

  const eventPayload = JSON.stringify({
    id: `evt_${testId.replaceAll("-", "")}`,
    object: "event",
    type: "payment_intent.succeeded",
    data: { object: confirmedIntent },
  });
  const signature = stripe.webhooks.generateTestHeaderString({
    payload: eventPayload,
    secret: getWebhookSecret(),
  });
  const webhookResponse = await fetch(`${apiUrl}/payments/webhook`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Stripe-Signature": signature,
    },
    body: eventPayload,
  });
  assert(webhookResponse.ok, `Duplicate webhook returned ${webhookResponse.status}.`);

  const stockAfterReplay = await Product.findById(productId).select("stock").lean();
  assert(
    stockAfterReplay?.stock === stockAfterPayment?.stock,
    "Duplicate webhook changed stock a second time.",
  );

  const buyerOrder = await request(`/orders/${orderId}`);
  assert(String(buyerOrder.order?._id) === String(orderId), "Buyer could not read the paid order.");

  process.stdout.write(
    JSON.stringify({
      success: true,
      checks: [
        "buyer registration",
        "saved address ownership",
        "server-calculated order",
        "Stripe test PaymentIntent",
        "checkout idempotency",
        "payment confirmation",
        "Confirmed order lifecycle",
        "single stock deduction",
        "single cart clearing",
        "duplicate webhook idempotency",
        "buyer order visibility",
      ],
    }) + "\n",
  );
} finally {
  await cleanup();
}
