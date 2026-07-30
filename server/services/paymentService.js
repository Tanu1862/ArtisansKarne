import { getStripe } from "../config/stripe.js";

const DEFAULT_CURRENCY =
  (process.env.STRIPE_CURRENCY || "usd").toLowerCase();

const toStripeAmount = (amount) => {
  const value = Number(amount);

  if (!Number.isFinite(value) || value <= 0) {
    throw new Error("Invalid payment amount.");
  }

  return Math.round(value * 100);
};

const getClient = () => {
  const stripe = getStripe();

  if (!stripe) {
    throw new Error("Stripe is not initialized.");
  }

  return stripe;
};

export const createPaymentIntent = async (order) => {
  try {
    if (!order?._id) {
      throw new Error("Order not found.");
    }

    const stripe = getClient();

    return await stripe.paymentIntents.create(
      {
        amount: toStripeAmount(order.grandTotal),

        currency: DEFAULT_CURRENCY,

        description: `Artisan's Corner Order #${order._id}`,

        automatic_payment_methods: {
          enabled: true,
        },

        metadata: {
          orderId: String(order._id),
          buyerId: String(order.buyer),
          paymentType: "Marketplace Order",
          total: String(order.grandTotal),
        },
      },
      {
        idempotencyKey: `order-${order._id}`,
      }
    );
  } catch (error) {
    throw new Error(
      `Stripe PaymentIntent Error: ${error.message}`
    );
  }
};

export const retrievePaymentIntent = async (
  paymentIntentId
) => {
  try {
    if (!paymentIntentId) {
      throw new Error("PaymentIntent id is required.");
    }

    const stripe = getClient();

    return await stripe.paymentIntents.retrieve(
      paymentIntentId
    );
  } catch (error) {
    throw new Error(
      `Retrieve PaymentIntent Error: ${error.message}`
    );
  }
};

export const refundPayment = async (
  paymentIntentId,
  amount = null
) => {
  try {
    if (!paymentIntentId) {
      throw new Error("PaymentIntent id is required.");
    }

    const stripe = getClient();

    const refundData = {
      payment_intent: paymentIntentId,
    };

    if (amount !== null) {
      refundData.amount = toStripeAmount(amount);
    }

    return await stripe.refunds.create(refundData);
  } catch (error) {
    throw new Error(
      `Stripe Refund Error: ${error.message}`
    );
  }
};