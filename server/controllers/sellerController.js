import mongoose from "mongoose";
import Store from "../models/Store.js";
import Product from "../models/Product.js";
import Order from "../models/Order.js";
import { safeSearchPattern } from "../utils/query.js";

const PRODUCT_STATUSES = ["Active", "Draft", "Inactive"];

const normalizeProductStatus = (status) =>
  PRODUCT_STATUSES.find(
    (value) => value.toLowerCase() === String(status || "").toLowerCase()
  );

const ORDER_STATUS_MAP = {
  pending: "Pending",
  confirmed: "Confirmed",
  processing: "Processing",
  packed: "Packed",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

const ORDER_TRANSITIONS = {
  Pending: ["Confirmed", "Processing", "Cancelled"],
  Confirmed: ["Processing", "Cancelled"],
  Processing: ["Packed", "Cancelled"],
  Packed: ["Shipped", "Cancelled"],
  Shipped: ["Delivered"],
  Delivered: [],
  Cancelled: [],
};

const calculateOverallOrderStatus = (items = []) => {
  const statuses = items.map((item) => item.status);
  if (statuses.every((status) => status === "Cancelled")) return "Cancelled";
  if (
    statuses.every((status) => ["Delivered", "Cancelled"].includes(status)) &&
    statuses.some((status) => status === "Delivered")
  ) return "Delivered";
  if (statuses.every((status) => ["Shipped", "Delivered", "Cancelled"].includes(status))) return "Shipped";
  if (statuses.every((status) => ["Packed", "Shipped", "Delivered", "Cancelled"].includes(status))) return "Packed";
  if (statuses.some((status) => ["Processing", "Packed", "Shipped", "Delivered"].includes(status))) return "Processing";
  return "Pending";
};

const isValidObjectId = (id) =>
  mongoose.Types.ObjectId.isValid(String(id || ""));

const getPagination = (query) => {
  const page = Math.max(
    Number.parseInt(query.page, 10) || 1,
    1
  );

  const limit = Math.min(
    Math.max(Number.parseInt(query.limit, 10) || 20, 1),
    100
  );

  return {
    page,
    limit,
    skip: (page - 1) * limit,
  };
};

const getApprovedStore = async (userId) =>
  Store.findOne({
    owner: userId,
    status: "approved",
  });

const requireApprovedStore = async (userId, res) => {
  const store = await getApprovedStore(userId);

  if (!store) {
    res.status(403).json({
      success: false,
      message:
        "An approved store is required to access seller features.",
    });

    return null;
  }

  return store;
};

/**
 * Seller dashboard statistics.
 */
export const getSellerDashboard = async (
  req,
  res,
  next
) => {
  try {
    const sellerId = req.user._id;

    const store = await requireApprovedStore(
      sellerId,
      res
    );

    if (!store) return;

    const [
      totalProducts,
      activeProducts,
      inactiveProducts,
      outOfStockProducts,
      totalOrders,
      pendingOrders,
      deliveredOrders,
      revenueResult,
      recentOrders,
    ] = await Promise.all([
      Product.countDocuments({
        seller: sellerId,
      }),

      Product.countDocuments({
        seller: sellerId,
        status: "Active",
      }),

      Product.countDocuments({
        seller: sellerId,
        status: {
          $in: ["Draft", "Inactive"],
        },
      }),

      Product.countDocuments({
        seller: sellerId,
        stock: {
          $lte: 0,
        },
      }),

      Order.countDocuments({
        "products.seller": sellerId,
      }),

      Order.countDocuments({
        "products.seller": sellerId,
        orderStatus: {
          $in: ["Pending", "Confirmed", "Processing", "Packed"],
        },
      }),

      Order.countDocuments({
        "products.seller": sellerId,
        orderStatus: "Delivered",
      }),

      Order.aggregate([
        {
          $match: {
            paymentStatus: "Paid",
            "products.seller": sellerId,
          },
        },
        {
          $unwind: "$products",
        },
        {
          $match: {
            "products.seller": sellerId,
          },
        },
        {
          $group: {
            _id: null,
            totalRevenue: {
              $sum: {
                $multiply: [
                  {
                    $ifNull: ["$products.unitPrice", 0],
                  },
                  {
                    $ifNull: ["$products.quantity", 0],
                  },
                ],
              },
            },
          },
        },
      ]),

      Order.find({
        "products.seller": sellerId,
      })
        .populate("buyer", "name email avatar")
        .populate(
          "products.product",
          "title images price discountPrice"
        )
        .sort({
          createdAt: -1,
        })
        .limit(5),
    ]);

    const totalRevenue = Number(
      (revenueResult[0]?.totalRevenue || 0).toFixed(2)
    );

    return res.status(200).json({
      success: true,
      dashboard: {
        store,
        stats: {
          totalProducts,
          activeProducts,
          inactiveProducts,
          outOfStockProducts,
          totalOrders,
          pendingOrders,
          deliveredOrders,
          totalRevenue,
        },
        recentOrders,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get logged-in seller's products.
 */
export const getSellerProducts = async (
  req,
  res,
  next
) => {
  try {
    const sellerId = req.user._id;

    const store = await requireApprovedStore(
      sellerId,
      res
    );

    if (!store) return;

    const { page, limit, skip } = getPagination(
      req.query
    );

    const filter = {
      seller: sellerId,
    };

    if (
      req.query.status &&
      normalizeProductStatus(req.query.status)
    ) {
      filter.status = normalizeProductStatus(req.query.status);
    }

    if (req.query.search?.trim()) {
      const search = safeSearchPattern(req.query.search);

      filter.$or = [
        {
          title: {
            $regex: search,
            $options: "i",
          },
        },
        {
          description: {
            $regex: search,
            $options: "i",
          },
        },
        {
          category: {
            $regex: search,
            $options: "i",
          },
        },
      ];
    }

    const [products, totalProducts] =
      await Promise.all([
        Product.find(filter)
          .sort({
            createdAt: -1,
          })
          .skip(skip)
          .limit(limit),

        Product.countDocuments(filter),
      ]);

    return res.status(200).json({
      success: true,
      count: products.length,
      totalProducts,
      page,
      totalPages: Math.ceil(
        totalProducts / limit
      ),
      products,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Create seller product.
 */
export const createSellerProduct = async (
  req,
  res,
  next
) => {
  try {
    const store = await requireApprovedStore(
      req.user._id,
      res
    );

    if (!store) return;

    const {
      title,
      description,
      category,
      subcategory = "",
      price,
      discountPrice,
      discount = 0,
      stock,
      sku,
      images = [],
      tags = [],
      weight,
      dimensions = "",
      status = "Active",
    } = req.body;

    if (
      !String(title || "").trim() ||
      !String(description || "").trim() ||
      !String(category || "").trim() ||
      price === undefined ||
      stock === undefined
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Title, description, category, price and stock are required.",
      });
    }

    const numericPrice = Number(price);
    const numericDiscountPrice =
      discountPrice === undefined || discountPrice === ""
        ? undefined
        : Number(discountPrice);
    const numericDiscount = Number(discount);
    const numericStock = Number(stock);

    if (
      !Number.isFinite(numericPrice) ||
      numericPrice < 0
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Price must be a valid non-negative number.",
      });
    }

    if (
      numericDiscountPrice !== undefined &&
      (!Number.isFinite(numericDiscountPrice) ||
        numericDiscountPrice < 0)
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Discount price must be a valid non-negative number.",
      });
    }

    if (
      numericDiscountPrice !== undefined &&
      numericDiscountPrice > numericPrice
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Discount price cannot exceed the regular price.",
      });
    }

    if (
      !Number.isFinite(numericDiscount) ||
      numericDiscount < 0 ||
      numericDiscount > 100
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Discount must be between 0 and 100.",
      });
    }

    if (
      !Number.isInteger(numericStock) ||
      numericStock < 0
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Stock must be a non-negative whole number.",
      });
    }

    const normalizedStatus = normalizeProductStatus(status);

    if (!normalizedStatus) {
      return res.status(400).json({
        success: false,
        message:
          "Product status must be Active, Draft, or Inactive.",
      });
    }

    if (!Array.isArray(images)) {
      return res.status(400).json({
        success: false,
        message: "Images must be an array.",
      });
    }

    const product = await Product.create({
      seller: req.user._id,
      title: String(title).trim(),
      description: String(description).trim(),
      category: String(category).trim(),
      subcategory: String(subcategory || "").trim(),
      price: numericPrice,
      discountPrice: numericDiscountPrice,
      discount: numericDiscount,
      stock: numericStock,
      sku: sku ? String(sku).trim() : undefined,
      tags: Array.isArray(tags)
        ? tags.map((tag) => String(tag).trim()).filter(Boolean)
        : [],
      weight:
        weight === undefined || weight === ""
          ? undefined
          : Number(weight),
      dimensions: String(dimensions || "").trim(),
      images: images.filter(
        (image) =>
          typeof image === "string" &&
          image.trim()
      ),
      status: normalizedStatus,
    });

    return res.status(201).json({
      success: true,
      message: "Product created successfully.",
      product,
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message:
          "A product with this SKU already exists.",
      });
    }

    next(error);
  }
};

/**
 * Update seller-owned product.
 */
export const updateSellerProduct = async (
  req,
  res,
  next
) => {
  try {
    const store = await requireApprovedStore(
      req.user._id,
      res
    );

    if (!store) return;

    const productId = req.params.id;

    if (!isValidObjectId(productId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product id.",
      });
    }

    const product = await Product.findOne({
      _id: productId,
      seller: req.user._id,
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message:
          "Product not found or you are not authorised to update it.",
      });
    }

    const textFields = [
      "title",
      "description",
      "category",
      "subcategory",
      "sku",
      "dimensions",
    ];

    textFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        product[field] = String(
          req.body[field]
        ).trim();
      }
    });

    if (
      req.body.title !== undefined &&
      !product.title
    ) {
      return res.status(400).json({
        success: false,
        message: "Product title cannot be empty.",
      });
    }

    if (
      req.body.description !== undefined &&
      !product.description
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Product description cannot be empty.",
      });
    }

    if (
      req.body.category !== undefined &&
      !product.category
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Product category cannot be empty.",
      });
    }

    if (req.body.price !== undefined) {
      const value = Number(req.body.price);

      if (!Number.isFinite(value) || value < 0) {
        return res.status(400).json({
          success: false,
          message:
            "Price must be a valid non-negative number.",
        });
      }

      product.price = value;
    }

    if (req.body.discountPrice !== undefined) {
      const value = Number(
        req.body.discountPrice
      );

      if (!Number.isFinite(value) || value < 0) {
        return res.status(400).json({
          success: false,
          message:
            "Discount price must be a valid non-negative number.",
        });
      }

      product.discountPrice = value;
    }

    if (
      product.discountPrice > product.price &&
      product.discountPrice !== 0
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Discount price cannot exceed the regular price.",
      });
    }

    if (req.body.discount !== undefined) {
      const value = Number(req.body.discount);

      if (
        !Number.isFinite(value) ||
        value < 0 ||
        value > 100
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Discount must be between 0 and 100.",
        });
      }

      product.discount = value;
    }

    if (req.body.stock !== undefined) {
      const value = Number(req.body.stock);

      if (!Number.isInteger(value) || value < 0) {
        return res.status(400).json({
          success: false,
          message:
            "Stock must be a non-negative whole number.",
        });
      }

      product.stock = value;
    }

    if (req.body.weight !== undefined) {
      const value =
        req.body.weight === "" ? undefined : Number(req.body.weight);

      if (
        value !== undefined &&
        (!Number.isFinite(value) || value < 0)
      ) {
        return res.status(400).json({
          success: false,
          message: "Weight must be a valid non-negative number.",
        });
      }

      product.weight = value;
    }

    if (req.body.tags !== undefined) {
      if (!Array.isArray(req.body.tags)) {
        return res.status(400).json({
          success: false,
          message: "Tags must be an array.",
        });
      }

      product.tags = req.body.tags
        .map((tag) => String(tag).trim())
        .filter(Boolean);
    }

    if (req.body.images !== undefined) {
      if (!Array.isArray(req.body.images)) {
        return res.status(400).json({
          success: false,
          message: "Images must be an array.",
        });
      }

      product.images = req.body.images.filter(
        (image) =>
          typeof image === "string" &&
          image.trim()
      );
    }

    if (req.body.status !== undefined) {
      const normalizedStatus = normalizeProductStatus(req.body.status);

      if (!normalizedStatus) {
        return res.status(400).json({
          success: false,
          message:
            "Product status must be Active, Draft, or Inactive.",
        });
      }

      product.status = normalizedStatus;
    }

    await product.save();

    return res.status(200).json({
      success: true,
      message: "Product updated successfully.",
      product,
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message:
          "A product with this SKU already exists.",
      });
    }

    next(error);
  }
};

/**
 * Delete seller-owned product.
 */
export const deleteSellerProduct = async (
  req,
  res,
  next
) => {
  try {
    const store = await requireApprovedStore(
      req.user._id,
      res
    );

    if (!store) return;

    const productId = req.params.id;

    if (!isValidObjectId(productId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product id.",
      });
    }

    const product = await Product.findOne({
      _id: productId,
      seller: req.user._id,
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message:
          "Product not found or you are not authorised to delete it.",
      });
    }

    const hasExistingOrder = await Order.exists({
      "products.product": product._id,
    });

    if (hasExistingOrder) {
      product.status = "Inactive";
      await product.save();

      return res.status(200).json({
        success: true,
        message:
          "Product has existing orders, so it was deactivated instead of permanently deleted.",
        product,
      });
    }

    await product.deleteOne();

    return res.status(200).json({
      success: true,
      message: "Product deleted successfully.",
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get seller's orders.
 */
export const getSellerOrders = async (
  req,
  res,
  next
) => {
  try {
    const store = await requireApprovedStore(
      req.user._id,
      res
    );

    if (!store) return;

    const { page, limit, skip } = getPagination(
      req.query
    );

    const filter = {
      "products.seller": req.user._id,
    };

    if (req.query.status) {
      const normalizedStatus =
        ORDER_STATUS_MAP[
          String(req.query.status).toLowerCase()
        ];

      if (!normalizedStatus) {
        return res.status(400).json({
          success: false,
          message: "Invalid order status filter.",
        });
      }

      filter.orderStatus = normalizedStatus;
    }

    const [orders, totalOrders] =
      await Promise.all([
        Order.find(filter)
          .populate("buyer", "name email avatar")
          .populate(
            "products.product",
            "title price discountPrice images"
          )
          .sort({
            createdAt: -1,
          })
          .skip(skip)
          .limit(limit),

        Order.countDocuments(filter),
      ]);

    return res.status(200).json({
      success: true,
      count: orders.length,
      totalOrders,
      page,
      totalPages: Math.ceil(totalOrders / limit),
      orders,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Update seller order status.
 */
export const updateSellerOrderStatus = async (
  req,
  res,
  next
) => {
  try {
    const store = await requireApprovedStore(
      req.user._id,
      res
    );

    if (!store) return;

    const orderId = req.params.id;

    if (!isValidObjectId(orderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order id.",
      });
    }

    const requestedStatus = String(
      req.body.status || ""
    ).toLowerCase();

    const normalizedStatus =
      ORDER_STATUS_MAP[requestedStatus];

    if (
      !normalizedStatus ||
      normalizedStatus === "Pending"
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Status must be processing, packed, shipped, delivered or cancelled.",
      });
    }

    const order = await Order.findOne({
      _id: orderId,
      "products.seller": req.user._id,
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message:
          "Order not found or it does not contain your products.",
      });
    }

    if (order.paymentStatus !== "Paid") {
      return res.status(400).json({
        success: false,
        message:
          "Order items cannot be processed until payment is completed.",
      });
    }

    const sellerItems = order.products.filter(
      (item) =>
        item.seller.toString() === req.user._id.toString()
    );

    const invalidTransition = sellerItems.some(
      (item) =>
        item.status !== normalizedStatus &&
        !ORDER_TRANSITIONS[item.status]?.includes(normalizedStatus)
    );

    if (invalidTransition) {
      return res.status(400).json({
        success: false,
        message: "Invalid order status transition.",
      });
    }

    sellerItems.forEach((item) => {
      item.status = normalizedStatus;
    });

    order.orderStatus = calculateOverallOrderStatus(order.products);

    if (order.orderStatus === "Delivered") {
      order.deliveredAt = new Date();
    }

    if (order.orderStatus === "Cancelled") {
      order.cancelledAt = new Date();
    }

    await order.save();

    return res.status(200).json({
      success: true,
      message: "Order status updated successfully.",
      order,
    });
  } catch (error) {
    next(error);
  }
};
