import mongoose from "mongoose";
import Cart from "../models/Cart.js";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import {
  getStripe,
  getWebhookSecret,
} from "../config/stripe.js";
import { createNotification } from "./notificationController.js";

const apiError = (message, statusCode = 500) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const expectedCurrency =
  (process.env.STRIPE_CURRENCY || "usd").toLowerCase();

const wait = (milliseconds) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

const safelyCreateNotification = async (notificationData) => {
  try {
    await createNotification(notificationData);
  } catch (error) {
    console.error(
      "Payment notification failed:",
      error.message
    );
  }
};

const restoreDeductedItems = async (items = []) => {
  if (!items.length) {
    return;
  }

  await Promise.all(
    items.map((item) =>
      Product.updateOne(
        {
          _id: item.product,
        },
        {
          $inc: {
            stock: Number(item.quantity),
          },
        }
      )
    )
  );
};

const deductOrderStock = async (order) => {
  const productIds = order.products.map(
    (item) => item.product
  );

  const inventory = await Product.find({
    _id: {
      $in: productIds,
    },
  })
    .select("_id title stock status")
    .lean();

  const productsById = new Map(
    inventory.map((product) => [
      product._id.toString(),
      product,
    ])
  );

  for (const item of order.products) {
    const product = productsById.get(
      item.product.toString()
    );

    if (!product) {
      throw apiError(
        `${item.title || "An ordered item"} no longer exists.`,
        409
      );
    }

    if (
      String(product.status).toLowerCase() !== "active"
    ) {
      throw apiError(
        `${product.title || item.title} is no longer available.`,
        409
      );
    }

    if (Number(product.stock) < Number(item.quantity)) {
      throw apiError(
        `Insufficient stock available for ${
          product.title || item.title
        }.`,
        409
      );
    }
  }

  const deductedItems = [];

  try {
    for (const item of order.products) {
      const result = await Product.updateOne(
        {
          _id: item.product,
          stock: {
            $gte: Number(item.quantity),
          },
          status: {
            $regex: /^active$/i,
          },
        },
        {
          $inc: {
            stock: -Number(item.quantity),
          },
        }
      );

      if (!result.modifiedCount) {
        throw apiError(
          `${item.title || "An ordered item"} is no longer in stock.`,
          409
        );
      }

      deductedItems.push({
        product: item.product,
        quantity: Number(item.quantity),
      });
    }
  } catch (error) {
    await restoreDeductedItems(deductedItems);
    throw error;
  }

  return deductedItems;
};

const clearPurchasedCartItems = async (order) => {
  const purchasedProductIds = order.products.map(
    (item) => item.product
  );

  await Cart.findOneAndUpdate(
    {
      user: order.buyer,
    },
    {
      $pull: {
        items: {
          product: {
            $in: purchasedProductIds,
          },
        },
      },
    }
  );
};

const notifyPaidOrder = async (order) => {
  const sellerIds = [
    ...new Set(
      order.products.map((item) =>
        item.seller.toString()
      )
    ),
  ];

  await Promise.all([
    safelyCreateNotification({
      user: order.buyer,
      title: "Payment received",
      message: `Your payment for order ${order._id} was received successfully.`,
      type: "payment",
      relatedId: order._id,
      dedupeKey: `payment-paid:${order._id}:buyer`,
    }),

    ...sellerIds.map((sellerId) =>
      safelyCreateNotification({
        user: sellerId,
        title: "New paid order",
        message: `A paid order (${order._id}) is ready for fulfilment.`,
        type: "order",
        relatedId: order._id,
        dedupeKey: `payment-paid:${order._id}:seller:${sellerId}`,
      })
    ),
  ]);
};

const finalizePaidOrder = async (
  order,
  paymentIntent
) => {
  if (order.paymentStatus === "Paid") {
    await clearPurchasedCartItems(order);
    return order;
  }

  if (
    paymentIntent.metadata?.orderId !== order._id.toString() ||
    paymentIntent.metadata?.buyerId !== order.buyer.toString()
  ) {
    throw apiError(
      "Payment intent does not belong to this order.",
      400
    );
  }

  const stripeAmount = Number(
    paymentIntent.amount_received ||
      paymentIntent.amount
  );

  const expectedAmount = Math.round(
    Number(order.grandTotal) * 100
  );

  if (
    !Number.isFinite(stripeAmount) ||
    stripeAmount !== expectedAmount
  ) {
    throw apiError(
      "The received payment amount does not match the order total.",
      400
    );
  }

  if (
    String(paymentIntent.currency || "").toLowerCase() !==
    expectedCurrency
  ) {
    throw apiError(
      "The payment currency does not match the order currency.",
      400
    );
  }

  const claimedOrder = await Order.findOneAndUpdate(
    {
      _id: order._id,
      paymentStatus: { $ne: "Paid" },
      paymentFinalizing: { $ne: true },
    },
    {
      $set: {
        paymentFinalizing: true,
        paymentFinalizingAt: new Date(),
      },
    },
    {
      returnDocument: "after",
    }
  ).select("+paymentFinalizing +paymentFinalizingAt");

  if (!claimedOrder) {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const currentOrder = await Order.findById(order._id);

      if (currentOrder?.paymentStatus === "Paid") {
        await clearPurchasedCartItems(currentOrder);
        return currentOrder;
      }

      await wait(100);
    }

    throw apiError(
      "Payment finalization is already in progress.",
      409
    );
  }

  let deductedItems = [];

  try {
    deductedItems = await deductOrderStock(claimedOrder);

    claimedOrder.stockDeducted = true;
    claimedOrder.paymentStatus = "Paid";
    if (claimedOrder.orderStatus === "Pending") {
      claimedOrder.orderStatus = "Confirmed";
    }
    claimedOrder.paymentFinalizing = false;
    claimedOrder.paymentFinalizingAt = null;
    claimedOrder.transactionId =
      paymentIntent.latest_charge?.toString?.() ||
      String(
        paymentIntent.latest_charge ||
          paymentIntent.id
      );
    claimedOrder.paidAt = new Date();

    await claimedOrder.save();
  } catch (error) {
    if (deductedItems.length) {
      await restoreDeductedItems(deductedItems);
    }

    await Order.updateOne(
      {
        _id: order._id,
        paymentStatus: { $ne: "Paid" },
      },
      {
        $set: {
          paymentFinalizing: false,
          paymentFinalizingAt: null,
          stockDeducted: false,
        },
      }
    );

    throw error;
  }

  await clearPurchasedCartItems(claimedOrder);
  await notifyPaidOrder(claimedOrder);

  return claimedOrder;
};

const markPaymentFailed = async (paymentIntent) => {
  const order = await Order.findOneAndUpdate(
    {
      paymentIntentId: paymentIntent.id,
      paymentStatus: {
        $in: ["Pending", "Processing"],
      },
    },
    {
      $set: {
        paymentStatus: "Failed",
      },
    },
    {
      returnDocument: "after",
    }
  );

  if (!order) {
    return;
  }

  await safelyCreateNotification({
    user: order.buyer,
    title: "Payment failed",
    message: `Payment for order ${order._id} could not be completed.`,
    type: "payment",
    relatedId: order._id,
    dedupeKey: `payment-failed:${order._id}:buyer`,
  });
};

const markOrderRefunded = async (charge) => {
  const paymentIntentId =
    typeof charge.payment_intent === "string"
      ? charge.payment_intent
      : charge.payment_intent?.id;

  if (!paymentIntentId) {
    return;
  }

  const order = await Order.findOne({
    paymentIntentId,
  });

  if (!order || order.paymentStatus === "Refunded") {
    return;
  }

  order.paymentStatus = "Refunded";

  if (order.stockDeducted) {
    await restoreDeductedItems(
      order.products.map((item) => ({
        product: item.product,
        quantity: Number(item.quantity),
      }))
    );

    order.stockDeducted = false;
  }

  await order.save();

  await safelyCreateNotification({
    user: order.buyer,
    title: "Payment refunded",
    message: `The payment for order ${order._id} has been refunded.`,
    type: "payment",
    relatedId: order._id,
    dedupeKey: `payment-refunded:${order._id}:buyer`,
  });
};

/**
 * Buyer: verify and finalise a successful payment.
 */
export const confirmPayment = async (
  req,
  res,
  next
) => {
  try {
    const { paymentIntentId } = req.body;

    if (!mongoose.Types.ObjectId.isValid(req.params.orderId)) {
      throw apiError("Invalid order id.", 400);
    }

    if (!paymentIntentId) {
      throw apiError(
        "Payment intent id is required.",
        400
      );
    }

    const order = await Order.findOne({
      _id: req.params.orderId,
      buyer: req.user._id,
      paymentIntentId,
    });

    if (!order) {
      throw apiError("Order not found.", 404);
    }

    if (order.orderStatus === "Cancelled") {
      throw apiError(
        "A cancelled order cannot be paid.",
        400
      );
    }

    if (order.paymentStatus === "Paid") {
      const paidOrder = await Order.findById(order._id)
        .populate("buyer", "name email phone")
        .populate(
          "products.product",
          "title images price discountPrice"
        );

      return res.json({
        success: true,
        message: "Payment was already confirmed.",
        order: paidOrder,
      });
    }

    const paymentIntent =
      await getStripe().paymentIntents.retrieve(
        paymentIntentId
      );

    if (paymentIntent.status !== "succeeded") {
      throw apiError(
        "Payment has not succeeded.",
        400
      );
    }

    await finalizePaidOrder(
      order,
      paymentIntent
    );

    const updatedOrder = await Order.findById(
      order._id
    )
      .populate("buyer", "name email phone")
      .populate(
        "products.product",
        "title images price discountPrice"
      );

    return res.json({
      success: true,
      message: "Payment confirmed successfully.",
      order: updatedOrder,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Stripe: process payment webhook events.
 *
 * Important:
 * This route must receive express.raw({ type: "application/json" }).
 */
export const stripeWebhook = async (
  req,
  res,
  next
) => {
  try {
    const signature =
      req.headers["stripe-signature"];

    if (!signature) {
      throw apiError(
        "Stripe webhook signature is missing.",
        400
      );
    }

    let event;

    try {
      event =
        getStripe().webhooks.constructEvent(
          req.body,
          signature,
          getWebhookSecret()
        );
    } catch (error) {
      console.error(
        "Stripe webhook signature error:",
        error.message
      );

      throw apiError(
        "Invalid Stripe webhook signature.",
        400
      );
    }

    switch (event.type) {
      case "payment_intent.succeeded": {
        const paymentIntent =
          event.data.object;

        const order = await Order.findOne({
          paymentIntentId: paymentIntent.id,
        });

        if (order) {
          await finalizePaidOrder(
            order,
            paymentIntent
          );
        }

        break;
      }

      case "payment_intent.payment_failed": {
        await markPaymentFailed(
          event.data.object
        );
        break;
      }

      case "payment_intent.canceled": {
        const paymentIntent =
          event.data.object;

        await Order.updateOne(
          {
            paymentIntentId: paymentIntent.id,
            paymentStatus: {
              $nin: ["Paid", "Refunded"],
            },
          },
          {
            $set: {
              paymentStatus: "Failed",
            },
          }
        );

        break;
      }

      case "charge.refunded": {
        await markOrderRefunded(
          event.data.object
        );
        break;
      }

      default:
        break;
    }

    return res.status(200).json({
      received: true,
    });
  } catch (error) {
    next(error);
  }
};
