import Stripe from "stripe";
import "./env.js";

let stripeClient = null;

const isPlaceholder = (value) =>
  !value ||
  /(?:\*{3,}|x{4,}|your[_-]|replace[_-]|placeholder)/i.test(
    value
  );

export const getStripe = () => {
  if (stripeClient) {
    return stripeClient;
  }

  const secretKey = process.env.STRIPE_SECRET_KEY;

  if (
    isPlaceholder(secretKey) ||
    !/^sk_(test|live)_/i.test(secretKey.trim())
  ) {
    const error = new Error(
      "Stripe secret key is missing or invalid."
    );
    error.statusCode = 503;
    throw error;
  }

  stripeClient = new Stripe(secretKey.trim(), {
    apiVersion: "2025-06-30.basil",
    appInfo: {
      name: "Artisan's Corner",
      version: "1.0.0",
    },
  });

  return stripeClient;
};

export const getWebhookSecret = () => {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;

  if (
    isPlaceholder(secret) ||
    !/^whsec_/i.test(secret.trim())
  ) {
    const error = new Error(
      "Stripe webhook secret is missing or invalid."
    );
    error.statusCode = 503;
    throw error;
  }

  return secret.trim();
};
