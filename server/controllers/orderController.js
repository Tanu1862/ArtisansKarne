import mongoose from "mongoose";
import Order from "../models/Order.js";
import Cart from "../models/Cart.js";
import Product from "../models/Product.js";
import User from "../models/User.js";
import {
  createPaymentIntent,
  retrievePaymentIntent,
} from "../services/paymentService.js";
import { createNotification } from "./notificationController.js";

const ORDER_STATUSES = [
  "Pending",
  "Confirmed",
  "Processing",
  "Packed",
  "Shipped",
  "Delivered",
  "Cancelled",
];

const PAYMENT_STATUSES = [
  "Pending",
  "Processing",
  "Paid",
  "Failed",
  "Refunded",
  "Cancelled",
];

const REQUIRED_ADDRESS_FIELDS = [
  "fullName",
  "phone",
  "address",
  "city",
  "pincode",
  "country",
];

const STATUS_TRANSITIONS = {
  Pending: ["Confirmed", "Processing", "Cancelled"],
  Confirmed: ["Processing", "Cancelled"],
  Processing: ["Packed", "Cancelled"],
  Packed: ["Shipped", "Cancelled"],
  Shipped: ["Delivered"],
  Delivered: [],
  Cancelled: [],
};

const isValidObjectId = (value) =>
  mongoose.Types.ObjectId.isValid(String(value || ""));

const roundMoney = (value) => Number(Number(value || 0).toFixed(2));

const cleanAddress = (address = {}) => ({
  fullName: String(address.fullName || "").trim(),
  phone: String(address.phone || "").trim(),
  address: String(address.address || "").trim(),
  city: String(address.city || "").trim(),
  state: String(address.state || "").trim(),
  pincode: String(address.pincode || "").trim(),
  country: String(address.country || "").trim(),
});

const isCompleteAddress = (address) =>
  Boolean(
    address &&
      REQUIRED_ADDRESS_FIELDS.every((field) =>
        String(address[field] || "").trim()
      )
  );

const canTransition = (currentStatus, nextStatus) =>
  currentStatus === nextStatus ||
  Boolean(STATUS_TRANSITIONS[currentStatus]?.includes(nextStatus));

const getPagination = (req) => {
  const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(
    Math.max(Number.parseInt(req.query.limit, 10) || 20, 1),
    100
  );

  return { page, limit, skip: (page - 1) * limit };
};

const populateOrder = (query) =>
  query
    .populate("buyer", "name email phone")
    .populate(
      "products.product",
      "title images price discountPrice stock status"
    );

const findPopulatedOrder = (id) =>
  populateOrder(Order.findById(id));

const notifySafely = async (data) => {
  try {
    await createNotification(data);
  } catch (error) {
    console.error("Order notification failed:", error.message);
  }
};

const calculateOrderStatus = (items) => {
  const activeStatuses = items
    .map((item) => item.status)
    .filter((status) => status !== "Cancelled");

  if (activeStatuses.length === 0) {
    return "Cancelled";
  }

  if (activeStatuses.every((status) => status === "Delivered")) {
    return "Delivered";
  }

  if (
    activeStatuses.every((status) =>
      ["Shipped", "Delivered"].includes(status)
    )
  ) {
    return "Shipped";
  }

  if (
    activeStatuses.every((status) =>
      ["Packed", "Shipped", "Delivered"].includes(status)
    )
  ) {
    return "Packed";
  }

  if (
    activeStatuses.some((status) =>
      ["Processing", "Packed", "Shipped", "Delivered"].includes(status)
    )
  ) {
    return "Processing";
  }

  return "Pending";
};

const restoreStock = async (order) => {
  if (!order.stockDeducted) {
    return;
  }

  await Promise.all(
    order.products
      .filter((item) => item.status !== "Cancelled")
      .map((item) =>
        Product.updateOne(
          { _id: item.product },
          { $inc: { stock: Number(item.quantity) } }
        )
      )
  );

  order.stockDeducted = false;
};

const listOrders = async (filter, req) => {
  const { page, limit, skip } = getPagination(req);
  const [orders, total] = await Promise.all([
    populateOrder(
      Order.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
    ),
    Order.countDocuments(filter),
  ]);

  return {
    orders,
    page,
    limit,
    pages: Math.ceil(total / limit),
    total,
  };
};

const buildOrderData = async (
  buyerId,
  shippingAddress,
  billingAddress
) => {
  const cart = await Cart.findOne({ user: buyerId }).populate({
    path: "items.product",
    select: "title images price discountPrice stock status seller",
  });

  if (!cart?.items?.length) {
    const error = new Error("Your cart is empty.");
    error.statusCode = 400;
    throw error;
  }

  if (!isCompleteAddress(shippingAddress)) {
    const error = new Error("A complete shipping address is required.");
    error.statusCode = 400;
    throw error;
  }

  const finalBillingAddress =
    billingAddress && Object.keys(billingAddress).length > 0
      ? billingAddress
      : shippingAddress;

  if (!isCompleteAddress(finalBillingAddress)) {
    const error = new Error("A complete billing address is required.");
    error.statusCode = 400;
    throw error;
  }

  const products = [];

  for (const cartItem of cart.items) {
    const product = cartItem.product;
    const quantity = Number(cartItem.quantity);

    if (!product) {
      const error = new Error(
        "One or more products in your cart no longer exist."
      );
      error.statusCode = 400;
      throw error;
    }

    if (product.status !== "Active") {
      const error = new Error(`${product.title} is currently unavailable.`);
      error.statusCode = 400;
      throw error;
    }

    if (!product.seller) {
      const error = new Error(
        `${product.title} does not have a valid seller.`
      );
      error.statusCode = 400;
      throw error;
    }

    if (!Number.isInteger(quantity) || quantity < 1) {
      const error = new Error(
        `Invalid quantity selected for ${product.title}.`
      );
      error.statusCode = 400;
      throw error;
    }

    if (Number(product.stock) < quantity) {
      const error = new Error(
        `Only ${product.stock} item(s) of ${product.title} are available.`
      );
      error.statusCode = 400;
      throw error;
    }

    const regularPrice = Number(product.price);
    const discountPrice = Number(product.discountPrice);

    if (!Number.isFinite(regularPrice) || regularPrice < 0) {
      const error = new Error(`${product.title} has an invalid price.`);
      error.statusCode = 400;
      throw error;
    }

    const unitPrice =
      Number.isFinite(discountPrice) &&
      discountPrice >= 0 &&
      discountPrice < regularPrice
        ? discountPrice
        : regularPrice;

    products.push({
      product: product._id,
      seller: product.seller,
      title: product.title,
      image: product.images?.[0] || "",
      unitPrice: roundMoney(unitPrice),
      quantity,
      status: "Pending",
    });
  }

  const subtotal = roundMoney(
    products.reduce(
      (total, item) => total + item.unitPrice * item.quantity,
      0
    )
  );
  const tax = roundMoney(subtotal * 0.08);
  const shippingFee = subtotal >= 75 ? 0 : 8.95;
  const discount = 0;
  const platformFee = roundMoney(subtotal * 0.05);

  return {
    buyer: buyerId,
    products,
    shippingAddress: cleanAddress(shippingAddress),
    billingAddress: cleanAddress(finalBillingAddress),
    subtotal,
    tax,
    shippingFee,
    discount,
    platformFee,
    vendorEarnings: roundMoney(subtotal - platformFee),
    grandTotal: roundMoney(subtotal + tax + shippingFee - discount),
    currency: String(process.env.STRIPE_CURRENCY || "usd").toLowerCase(),
    paymentMethod: "Stripe",
    paymentStatus: "Pending",
    orderStatus: "Pending",
    stockDeducted: false,
  };
};

export const createOrder = async (req, res, next) => {
  try {
    const { shippingAddress, billingAddress } = req.body || {};
    const checkoutKey = String(req.get("idempotency-key") || "").trim();

    if (checkoutKey && !/^[A-Za-z0-9_-]{16,100}$/.test(checkoutKey)) {
      return res.status(400).json({
        success: false,
        message: "Invalid checkout idempotency key.",
      });
    }

    if (checkoutKey) {
      const existingOrder = await Order.findOne({
        checkoutKey,
        buyer: req.user._id,
      }).select("+checkoutKey");

      if (existingOrder) {
        let payment = null;
        if (existingOrder.paymentIntentId) {
          try {
            const intent = await retrievePaymentIntent(existingOrder.paymentIntentId);
            payment = {
              paymentIntentId: intent.id,
              clientSecret: intent.client_secret,
            };
          } catch {
            payment = null;
          }
        }

        return res.status(200).json({
          success: true,
          message: "Existing checkout session restored.",
          order: await findPopulatedOrder(existingOrder._id),
          payment,
          paymentFallback: !payment,
          idempotentReplay: true,
        });
      }
    }

    const buyer = await User.findById(req.user._id).select("addresses");
    const shippingId = shippingAddress?._id;
    const billingId = billingAddress?._id || shippingId;
    const savedShipping = buyer?.addresses?.id(shippingId);
    const savedBilling = buyer?.addresses?.id(billingId);

    if (!savedShipping || !savedBilling) {
      return res.status(400).json({
        success: false,
        message: "Select saved shipping and billing addresses owned by your account.",
      });
    }

    const orderData = await buildOrderData(
      req.user._id,
      savedShipping.toObject(),
      savedBilling.toObject()
    );
    if (checkoutKey) orderData.checkoutKey = checkoutKey;
    const order = await Order.create(orderData);

    try {
      const paymentIntent = await createPaymentIntent(order);

      if (!paymentIntent?.id || !paymentIntent?.client_secret) {
        throw new Error(
          "Payment service did not return a valid payment intent."
        );
      }

      order.paymentIntentId = paymentIntent.id;
      order.paymentStatus = "Processing";
      await order.save();

      return res.status(201).json({
        success: true,
        message:
          "Order created successfully. Complete payment to confirm it.",
        order: await findPopulatedOrder(order._id),
        payment: {
          paymentIntentId: paymentIntent.id,
          clientSecret: paymentIntent.client_secret,
        },
        paymentFallback: false,
      });
    } catch (paymentError) {
      if (process.env.NODE_ENV === "production") {
        await order.deleteOne();
        paymentError.statusCode = paymentError.statusCode || 503;
        throw paymentError;
      }

      console.warn(
        "Stripe is unavailable; development order created with pending payment:",
        paymentError.message
      );

      order.paymentIntentId = undefined;
      order.paymentStatus = "Pending";
      order.orderStatus = "Pending";
      await order.save();

      return res.status(201).json({
        success: true,
        message:
          "Order created successfully. Payment is pending because online payment is unavailable.",
        order: await findPopulatedOrder(order._id),
        payment: null,
        paymentFallback: true,
      });
    }
  } catch (error) {
    return next(error);
  }
};

export const myOrders = async (req, res, next) => {
  try {
    const filter = { buyer: req.user._id };

    if (req.query.status) {
      if (!ORDER_STATUSES.includes(req.query.status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid order status.",
        });
      }
      filter.orderStatus = req.query.status;
    }

    if (req.query.paymentStatus) {
      if (!PAYMENT_STATUSES.includes(req.query.paymentStatus)) {
        return res.status(400).json({
          success: false,
          message: "Invalid payment status.",
        });
      }
      filter.paymentStatus = req.query.paymentStatus;
    }

    return res.json({
      success: true,
      ...(await listOrders(filter, req)),
    });
  } catch (error) {
    return next(error);
  }
};

export const getMyOrder = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order id.",
      });
    }

    const order = await populateOrder(
      Order.findOne({
        _id: req.params.id,
        buyer: req.user._id,
      })
    );

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    return res.json({ success: true, order });
  } catch (error) {
    return next(error);
  }
};

export const cancelMyOrder = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order id.",
      });
    }

    const order = await Order.findOne({
      _id: req.params.id,
      buyer: req.user._id,
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    if (order.orderStatus === "Cancelled") {
      return res.status(400).json({
        success: false,
        message: "This order is already cancelled.",
      });
    }

    if (!["Pending", "Confirmed", "Processing"].includes(order.orderStatus)) {
      return res.status(400).json({
        success: false,
        message: "This order can no longer be cancelled.",
      });
    }

    if (order.paymentStatus === "Paid") {
      return res.status(400).json({
        success: false,
        message:
          "A paid order cannot be cancelled directly. Please request a refund.",
      });
    }

    await restoreStock(order);
    order.products.forEach((item) => {
      if (item.status !== "Delivered") {
        item.status = "Cancelled";
      }
    });
    order.orderStatus = "Cancelled";
    order.paymentStatus = "Cancelled";
    order.cancellationReason = String(req.body?.reason || "Cancelled by buyer")
      .trim()
      .slice(0, 500);
    await order.save();

    await notifySafely({
      user: order.buyer,
      title: "Order cancelled",
      message: `Your order ${order._id} has been cancelled.`,
      type: "order",
      relatedId: order._id,
      dedupeKey: `order-cancelled:${order._id}`,
    });

    return res.json({
      success: true,
      message: "Order cancelled successfully.",
      order: await findPopulatedOrder(order._id),
    });
  } catch (error) {
    return next(error);
  }
};

export const sellerOrders = async (req, res, next) => {
  try {
    const sellerId = req.user._id;
    const filter = { "products.seller": sellerId };

    if (req.query.status) {
      if (!ORDER_STATUSES.includes(req.query.status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid order status.",
        });
      }
      filter.products = {
        $elemMatch: {
          seller: sellerId,
          status: req.query.status,
        },
      };
    }

    const result = await listOrders(filter, req);
    const sellerIdString = sellerId.toString();

    result.orders = result.orders.map((order) => {
      const data = order.toObject();
      const products = data.products.filter(
        (item) => item.seller?.toString() === sellerIdString
      );

      return {
        ...data,
        products,
        sellerSubtotal: roundMoney(
          products.reduce(
            (total, item) =>
              total + Number(item.unitPrice) * Number(item.quantity),
            0
          )
        ),
      };
    });

    return res.json({ success: true, ...result });
  } catch (error) {
    return next(error);
  }
};

export const updateSellerOrderItem = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { itemId, status } = req.body || {};

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "A valid order id is required.",
      });
    }

    if (!ORDER_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order status.",
      });
    }

    const order = await Order.findById(id);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    const isAdmin = req.user.role === "admin";
    const requestedItem = itemId
      ? order.products.id(itemId)
      : null;

    if (
      itemId &&
      (!isValidObjectId(itemId) || !requestedItem)
    ) {
      return res.status(404).json({
        success: false,
        message: "Order item not found.",
      });
    }

    const items = requestedItem
      ? [requestedItem]
      : order.products.filter(
          (item) =>
            isAdmin ||
            item.seller.toString() === req.user._id.toString()
        );

    if (
      !items.length ||
      (!isAdmin &&
        items.some(
          (item) =>
            item.seller.toString() !== req.user._id.toString()
        ))
    ) {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to update these order items.",
      });
    }

    if (order.paymentStatus !== "Paid") {
      return res.status(400).json({
        success: false,
        message:
          "Order items cannot be processed until payment is completed.",
      });
    }

    const invalidItem = items.find(
      (item) => !canTransition(item.status, status)
    );

    if (invalidItem) {
      return res.status(400).json({
        success: false,
        message: `Item status cannot be changed from ${invalidItem.status} to ${status}.`,
      });
    }

    if (status === "Cancelled") {
      return res.status(400).json({
        success: false,
        message: "A paid order item cannot be cancelled directly.",
      });
    }

    items.forEach((item) => {
      item.status = status;
    });

    order.orderStatus = calculateOrderStatus(order.products);
    await order.save();

    await notifySafely({
      user: order.buyer,
      title: "Order status updated",
      message: `Your order ${order._id} is now ${order.orderStatus}.`,
      type: "order",
      relatedId: order._id,
      dedupeKey: `seller-order:${order._id}:${req.user._id}:${status}`,
    });

    return res.json({
      success: true,
      message: "Order item status updated successfully.",
      order: await findPopulatedOrder(order._id),
    });
  } catch (error) {
    return next(error);
  }
};

export const adminOrders = async (req, res, next) => {
  try {
    const filter = {};

    if (req.query.status) {
      if (!ORDER_STATUSES.includes(req.query.status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid order status.",
        });
      }
      filter.orderStatus = req.query.status;
    }

    if (req.query.paymentStatus) {
      if (!PAYMENT_STATUSES.includes(req.query.paymentStatus)) {
        return res.status(400).json({
          success: false,
          message: "Invalid payment status.",
        });
      }
      filter.paymentStatus = req.query.paymentStatus;
    }

    if (req.query.buyer) {
      if (!isValidObjectId(req.query.buyer)) {
        return res.status(400).json({
          success: false,
          message: "Invalid buyer id.",
        });
      }
      filter.buyer = req.query.buyer;
    }

    const search = String(req.query.search || "").trim();
    if (search && isValidObjectId(search)) {
      filter._id = search;
    }

    return res.json({
      success: true,
      ...(await listOrders(filter, req)),
    });
  } catch (error) {
    return next(error);
  }
};

export const updateAdminOrder = async (req, res, next) => {
  try {
    const { status, orderStatus, paymentStatus } = req.body || {};
    const nextOrderStatus = orderStatus || status;

    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order id.",
      });
    }

    if (!nextOrderStatus && !paymentStatus) {
      return res.status(400).json({
        success: false,
        message: "An order status or payment status is required.",
      });
    }

    if (nextOrderStatus && !ORDER_STATUSES.includes(nextOrderStatus)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order status.",
      });
    }

    if (paymentStatus && !PAYMENT_STATUSES.includes(paymentStatus)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment status.",
      });
    }

    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    if (
      nextOrderStatus &&
      !canTransition(order.orderStatus, nextOrderStatus)
    ) {
      return res.status(400).json({
        success: false,
        message: `Order status cannot be changed from ${order.orderStatus} to ${nextOrderStatus}.`,
      });
    }

    if (
      nextOrderStatus === "Cancelled" &&
      order.paymentStatus === "Paid" &&
      paymentStatus !== "Refunded"
    ) {
      return res.status(400).json({
        success: false,
        message:
          "A paid order must be refunded before it can be cancelled.",
      });
    }

    if (
      paymentStatus === "Paid" &&
      order.paymentStatus !== "Paid" &&
      !order.stockDeducted
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Payment must be confirmed through the Stripe payment endpoint so stock can be deducted safely.",
      });
    }

    const shouldRestoreStock =
      order.stockDeducted &&
      (paymentStatus === "Refunded" ||
        paymentStatus === "Failed" ||
        nextOrderStatus === "Cancelled");

    if (shouldRestoreStock) {
      await restoreStock(order);
    }

    if (paymentStatus) {
      order.paymentStatus = paymentStatus;
    }

    if (nextOrderStatus) {
      order.products.forEach((item) => {
        if (
          nextOrderStatus === "Cancelled" &&
          item.status !== "Delivered"
        ) {
          item.status = "Cancelled";
        } else if (
          nextOrderStatus !== "Cancelled" &&
          canTransition(item.status, nextOrderStatus)
        ) {
          item.status = nextOrderStatus;
        }
      });
      order.orderStatus = nextOrderStatus;
    }

    await order.save();

    await notifySafely({
      user: order.buyer,
      title: "Order updated",
      message: `Order ${order._id} has been updated.`,
      type: paymentStatus ? "payment" : "order",
      relatedId: order._id,
      dedupeKey: `admin-order:${order._id}:${nextOrderStatus || ""}:${
        paymentStatus || ""
      }`,
    });

    return res.json({
      success: true,
      message: "Order updated successfully.",
      order: await findPopulatedOrder(order._id),
    });
  } catch (error) {
    return next(error);
  }
};
