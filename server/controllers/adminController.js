import mongoose from "mongoose";
import { safeSearchPattern } from "../utils/query.js";
import User from "../models/User.js";
import Store from "../models/Store.js";
import Product from "../models/Product.js";
import Order from "../models/Order.js";
import { createNotification } from "./notificationController.js";

const USER_ROLES = ["buyer", "seller", "admin"];

const STORE_STATUSES = [
  "pending",
  "approved",
  "rejected",
  "suspended",
];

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

/**
 * Admin dashboard statistics.
 */
export const getAdminDashboard = async (
  req,
  res,
  next
) => {
  try {
    const [
      totalUsers,
      totalBuyers,
      totalSellers,
      totalAdmins,
      totalStores,
      pendingStores,
      approvedStores,
      rejectedStores,
      suspendedStores,
      totalProducts,
      activeProducts,
      outOfStockProducts,
      totalOrders,
      pendingOrders,
      deliveredOrders,
      cancelledOrders,
      revenueResult,
      recentOrders,
      recentStores,
    ] = await Promise.all([
      User.countDocuments(),

      User.countDocuments({
        role: "buyer",
      }),

      User.countDocuments({
        role: "seller",
      }),

      User.countDocuments({
        role: "admin",
      }),

      Store.countDocuments(),

      Store.countDocuments({
        status: "pending",
      }),

      Store.countDocuments({
        status: "approved",
      }),

      Store.countDocuments({
        status: "rejected",
      }),

      Store.countDocuments({
        status: "suspended",
      }),

      Product.countDocuments(),

      Product.countDocuments({
        status: "Active",
      }),

      Product.countDocuments({
        stock: {
          $lte: 0,
        },
      }),

      Order.countDocuments(),

      Order.countDocuments({
        orderStatus: {
          $in: ["Pending", "Confirmed", "Processing", "Packed"],
        },
      }),

      Order.countDocuments({
        orderStatus: "Delivered",
      }),

      Order.countDocuments({
        orderStatus: "Cancelled",
      }),

      Order.aggregate([
        {
          $match: {
            paymentStatus: "Paid",
          },
        },
        {
          $group: {
            _id: null,
            totalRevenue: {
              $sum: {
                $ifNull: ["$grandTotal", 0],
              },
            },
          },
        },
      ]),

      Order.find()
        .populate("buyer", "name email avatar")
        .populate(
          "products.product",
          "title price discountPrice images"
        )
        .sort({
          createdAt: -1,
        })
        .limit(5),

      Store.find()
        .populate("owner", "name email role")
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
        users: {
          totalUsers,
          totalBuyers,
          totalSellers,
          totalAdmins,
        },

        stores: {
          totalStores,
          pendingStores,
          approvedStores,
          rejectedStores,
          suspendedStores,
        },

        products: {
          totalProducts,
          activeProducts,
          outOfStockProducts,
        },

        orders: {
          totalOrders,
          pendingOrders,
          deliveredOrders,
          cancelledOrders,
        },

        totalRevenue,
        recentOrders,
        recentStores,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get all users.
 */
export const getAllUsers = async (
  req,
  res,
  next
) => {
  try {
    const { page, limit, skip } = getPagination(
      req.query
    );

    const filter = {};

    if (
      req.query.role &&
      USER_ROLES.includes(
        String(req.query.role).toLowerCase()
      )
    ) {
      filter.role = String(
        req.query.role
      ).toLowerCase();
    }

    if (req.query.search?.trim()) {
      const search = safeSearchPattern(req.query.search);

      filter.$or = [
        {
          name: {
            $regex: search,
            $options: "i",
          },
        },
        {
          email: {
            $regex: search,
            $options: "i",
          },
        },
      ];
    }

    const [users, totalUsers] = await Promise.all([
      User.find(filter)
        .select("-password")
        .sort({
          createdAt: -1,
        })
        .skip(skip)
        .limit(limit),

      User.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      count: users.length,
      totalUsers,
      page,
      totalPages: Math.ceil(totalUsers / limit),
      users,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Update a user's role.
 */
export const updateUserRole = async (
  req,
  res,
  next
) => {
  try {
    const userId = req.params.id;

    if (!isValidObjectId(userId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user id.",
      });
    }

    const role = String(
      req.body.role || ""
    ).toLowerCase();

    if (!USER_ROLES.includes(role)) {
      return res.status(400).json({
        success: false,
        message:
          "Role must be buyer, seller or admin.",
      });
    }

    if (
      req.user._id.toString() === userId &&
      role !== "admin"
    ) {
      return res.status(400).json({
        success: false,
        message:
          "You cannot remove your own admin role.",
      });
    }

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    user.role = role;
    await user.save();

    return res.status(200).json({
      success: true,
      message: "User role updated successfully.",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Delete a user.
 */
export const deleteUser = async (
  req,
  res,
  next
) => {
  try {
    const userId = req.params.id;

    if (!isValidObjectId(userId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user id.",
      });
    }

    if (req.user._id.toString() === userId) {
      return res.status(400).json({
        success: false,
        message:
          "You cannot delete your own admin account.",
      });
    }

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const hasOrders = await Order.exists({
      buyer: user._id,
    });

    if (hasOrders) {
      return res.status(409).json({
        success: false,
        message:
          "This user has existing orders and cannot be permanently deleted.",
      });
    }

    const ownedStore = await Store.findOne({
      owner: user._id,
    });

    if (ownedStore) {
      return res.status(409).json({
        success: false,
        message:
          "This user owns a store. Remove or transfer the store before deleting the user.",
      });
    }

    await user.deleteOne();

    return res.status(200).json({
      success: true,
      message: "User deleted successfully.",
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get all stores.
 */
export const getAllStores = async (
  req,
  res,
  next
) => {
  try {
    const { page, limit, skip } = getPagination(
      req.query
    );

    const filter = {};

    if (
      req.query.status &&
      STORE_STATUSES.includes(
        String(req.query.status).toLowerCase()
      )
    ) {
      filter.status = String(
        req.query.status
      ).toLowerCase();
    }

    if (req.query.search?.trim()) {
      const search = safeSearchPattern(req.query.search);

      filter.$or = [
        {
          name: {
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
          slug: {
            $regex: search,
            $options: "i",
          },
        },
      ];
    }

    const [stores, totalStores] =
      await Promise.all([
        Store.find(filter)
          .populate("owner", "name email role avatar")
          .sort({
            createdAt: -1,
          })
          .skip(skip)
          .limit(limit),

        Store.countDocuments(filter),
      ]);

    return res.status(200).json({
      success: true,
      count: stores.length,
      totalStores,
      page,
      totalPages: Math.ceil(totalStores / limit),
      stores,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Approve, reject, suspend or reset store status.
 */
export const updateStoreStatus = async (
  req,
  res,
  next
) => {
  try {
    const storeId = req.params.id;

    if (!isValidObjectId(storeId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid store id.",
      });
    }

    const status = String(
      req.body.status || ""
    ).toLowerCase();

    const rejectionReason = String(
      req.body.rejectionReason || ""
    ).trim();

    if (!STORE_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid store status.",
      });
    }

    if (status === "rejected" && !rejectionReason) {
      return res.status(400).json({
        success: false,
        message:
          "Rejection reason is required when rejecting a store.",
      });
    }

    const store = await Store.findById(storeId);

    if (!store) {
      return res.status(404).json({
        success: false,
        message: "Store not found.",
      });
    }

    store.status = status;
    store.rejectionReason =
      status === "rejected" ? rejectionReason : "";

    await store.save();

    if (status === "approved") {
      await User.findByIdAndUpdate(store.owner, {
        role: "seller",
      });
    }

    if (
      ["rejected", "suspended"].includes(status)
    ) {
      await Product.updateMany(
        {
          seller: store.owner,
        },
        {
          $set: {
            status: "Inactive",
          },
        }
      );
    }

    if (status === "approved") {
      await Product.updateMany(
        {
          seller: store.owner,
        },
        {
          $set: {
            status: "Active",
          },
        }
      );
    }

    const notificationMessages = {
      pending:
        "Your store application is under review.",
      approved:
        "Your store has been approved. You can now start selling.",
      rejected: `Your store application was rejected. Reason: ${rejectionReason}`,
      suspended:
        "Your store has been suspended. Please contact support for more information.",
    };

    try {
      await createNotification({
        user: store.owner,
        title: "Store application updated",
        message: notificationMessages[status],
        type: "store",
        relatedId: store._id,
      });
    } catch (notificationError) {
      console.error(
        "Store notification creation failed:",
        notificationError.message
      );
    }

    const updatedStore = await Store.findById(
      store._id
    ).populate("owner", "name email role avatar");

    return res.status(200).json({
      success: true,
      message: `Store status updated to ${status}.`,
      store: updatedStore,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get all products.
 */
export const getAllProducts = async (
  req,
  res,
  next
) => {
  try {
    const { page, limit, skip } = getPagination(
      req.query
    );

    const filter = {};

    if (
      req.query.status &&
      normalizeProductStatus(req.query.status)
    ) {
      filter.status = normalizeProductStatus(req.query.status);
    }

    if (req.query.category?.trim()) {
      filter.category = {
        $regex: safeSearchPattern(req.query.category),
        $options: "i",
      };
    }

    if (req.query.seller) {
      if (!isValidObjectId(req.query.seller)) {
        return res.status(400).json({
          success: false,
          message: "Invalid seller id.",
        });
      }

      filter.seller = req.query.seller;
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
        {
          sku: {
            $regex: search,
            $options: "i",
          },
        },
      ];
    }

    const [products, totalProducts] =
      await Promise.all([
        Product.find(filter)
          .populate("seller", "name email role avatar")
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
 * Delete or deactivate product as admin.
 */
export const deleteProductByAdmin = async (
  req,
  res,
  next
) => {
  try {
    const productId = req.params.id;

    if (!isValidObjectId(productId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product id.",
      });
    }

    const product = await Product.findById(
      productId
    );

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found.",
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

export const updateProductByAdmin = async (req, res, next) => {
  try {
    const productId = req.params.id;
    if (!isValidObjectId(productId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product id.",
      });
    }

    const allowed = ["status", "isFeatured"];
    const updates = {};
    for (const field of allowed) {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    }

    if (!Object.keys(updates).length) {
      return res.status(400).json({
        success: false,
        message: "Provide status or isFeatured.",
      });
    }

    if (updates.status !== undefined) {
      const normalized = normalizeProductStatus(updates.status);
      if (!normalized) {
        return res.status(400).json({
          success: false,
          message: "Status must be Active, Draft, or Inactive.",
        });
      }
      updates.status = normalized;
    }

    if (
      updates.isFeatured !== undefined &&
      typeof updates.isFeatured !== "boolean"
    ) {
      return res.status(400).json({
        success: false,
        message: "isFeatured must be a boolean.",
      });
    }

    const product = await Product.findByIdAndUpdate(
      productId,
      updates,
      { new: true, runValidators: true }
    ).populate("seller", "name email");

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Product updated successfully.",
      product,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get all orders.
 */
export const getAllOrders = async (
  req,
  res,
  next
) => {
  try {
    const { page, limit, skip } = getPagination(
      req.query
    );

    const filter = {};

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

    if (req.query.paymentStatus?.trim()) {
      filter.paymentStatus =
        req.query.paymentStatus.trim();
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

    const [orders, totalOrders] =
      await Promise.all([
        Order.find(filter)
          .populate("buyer", "name email avatar")
          .populate(
            "products.product",
            "title price discountPrice images"
          )
          .populate(
            "products.seller",
            "name email avatar"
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
 * Update order status as admin.
 */
export const updateOrderStatusByAdmin = async (
  req,
  res,
  next
) => {
  try {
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

    if (!normalizedStatus) {
      return res.status(400).json({
        success: false,
        message: "Invalid order status.",
      });
    }

    const order = await Order.findById(orderId);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    order.orderStatus = normalizedStatus;

    if (normalizedStatus === "Delivered") {
      order.deliveredAt = new Date();
      order.cancelledAt = undefined;
    }

    if (normalizedStatus === "Cancelled") {
      order.cancelledAt = new Date();
      order.deliveredAt = undefined;
    }

    if (
      !["Delivered", "Cancelled"].includes(
        normalizedStatus
      )
    ) {
      order.deliveredAt = undefined;
      order.cancelledAt = undefined;
    }

    await order.save();

    try {
      await createNotification({
        user: order.buyer,
        title: "Order status updated",
        message: `Your order status is now ${normalizedStatus}.`,
        type: "order",
        relatedId: order._id,
      });
    } catch (notificationError) {
      console.error(
        "Order notification creation failed:",
        notificationError.message
      );
    }

    return res.status(200).json({
      success: true,
      message: "Order status updated successfully.",
      order,
    });
  } catch (error) {
    next(error);
  }
};
