import Order from "../models/Order.js";
import Product from "../models/Product.js";
import Store from "../models/Store.js";
import User from "../models/User.js";
import { getDateRange, getPagination } from "../utils/query.js";

const monthProjection = {
  year: { $year: "$createdAt" },
  month: { $month: "$createdAt" },
};

const monthlySort = { "_id.year": 1, "_id.month": 1 };

export const getSellerRevenue = async (req, res, next) => {
  try {
    const { page, limit, skip } = getPagination(req.query);
    const { start, end } = getDateRange(req.query);
    const sellerId = req.user._id;
    const match = {
      paymentStatus: "Paid",
      createdAt: { $gte: start, $lte: end },
      "products.seller": sellerId,
    };

    const [orders, totalOrders, totals] = await Promise.all([
      Order.find(match)
        .select("products grandTotal paymentStatus orderStatus paidAt createdAt buyer")
        .populate("buyer", "name email")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Order.countDocuments(match),
      Order.aggregate([
        { $match: match },
        { $unwind: "$products" },
        { $match: { "products.seller": sellerId } },
        {
          $group: {
            _id: null,
            grossRevenue: {
              $sum: { $multiply: ["$products.unitPrice", "$products.quantity"] },
            },
          },
        },
      ]),
    ]);

    const revenueOrders = orders.map((order) => ({
      ...order,
      sellerRevenue: order.products
        .filter((item) => String(item.seller) === String(sellerId))
        .reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    }));

    return res.status(200).json({
      success: true,
      revenue: {
        grossRevenue: Number(totals[0]?.grossRevenue || 0),
        orders: revenueOrders,
      },
      page,
      totalPages: Math.ceil(totalOrders / limit),
      totalOrders,
    });
  } catch (error) {
    next(error);
  }
};

export const getSellerAnalytics = async (req, res, next) => {
  try {
    const { start, end } = getDateRange(req.query);
    const sellerId = req.user._id;
    const orderMatch = {
      createdAt: { $gte: start, $lte: end },
      "products.seller": sellerId,
    };

    const [monthly, statusBreakdown, topProducts, inventory] = await Promise.all([
      Order.aggregate([
        { $match: { ...orderMatch, paymentStatus: "Paid" } },
        { $unwind: "$products" },
        { $match: { "products.seller": sellerId } },
        {
          $group: {
            _id: monthProjection,
            revenue: { $sum: { $multiply: ["$products.unitPrice", "$products.quantity"] } },
            units: { $sum: "$products.quantity" },
            orders: { $addToSet: "$_id" },
          },
        },
        { $sort: monthlySort },
        { $project: { _id: 0, year: "$_id.year", month: "$_id.month", revenue: 1, units: 1, orders: { $size: "$orders" } } },
      ]),
      Order.aggregate([
        { $match: orderMatch },
        { $group: { _id: "$orderStatus", count: { $sum: 1 } } },
        { $project: { _id: 0, status: "$_id", count: 1 } },
      ]),
      Order.aggregate([
        { $match: { ...orderMatch, paymentStatus: "Paid" } },
        { $unwind: "$products" },
        { $match: { "products.seller": sellerId } },
        { $group: { _id: "$products.product", title: { $first: "$products.title" }, units: { $sum: "$products.quantity" }, revenue: { $sum: { $multiply: ["$products.unitPrice", "$products.quantity"] } } } },
        { $sort: { revenue: -1 } },
        { $limit: 10 },
        { $project: { _id: 0, productId: "$_id", title: 1, units: 1, revenue: 1 } },
      ]),
      Product.aggregate([
        { $match: { seller: sellerId } },
        { $group: { _id: null, total: { $sum: 1 }, active: { $sum: { $cond: [{ $eq: ["$status", "Active"] }, 1, 0] } }, outOfStock: { $sum: { $cond: [{ $lte: ["$stock", 0] }, 1, 0] } }, stockUnits: { $sum: "$stock" } } },
        { $project: { _id: 0 } },
      ]),
    ]);

    return res.status(200).json({
      success: true,
      analytics: { range: { from: start, to: end }, monthly, statusBreakdown, topProducts, inventory: inventory[0] || { total: 0, active: 0, outOfStock: 0, stockUnits: 0 } },
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminAnalytics = async (req, res, next) => {
  try {
    const { start, end } = getDateRange(req.query);
    const dateMatch = { createdAt: { $gte: start, $lte: end } };
    const [monthly, orderStatuses, categorySales, userGrowth, storeGrowth] = await Promise.all([
      Order.aggregate([
        { $match: { ...dateMatch, paymentStatus: "Paid" } },
        { $group: { _id: monthProjection, revenue: { $sum: "$grandTotal" }, platformFees: { $sum: "$platformFee" }, orders: { $sum: 1 } } },
        { $sort: monthlySort },
        { $project: { _id: 0, year: "$_id.year", month: "$_id.month", revenue: 1, platformFees: 1, orders: 1 } },
      ]),
      Order.aggregate([{ $match: dateMatch }, { $group: { _id: "$orderStatus", count: { $sum: 1 } } }, { $project: { _id: 0, status: "$_id", count: 1 } }]),
      Order.aggregate([
        { $match: { ...dateMatch, paymentStatus: "Paid" } },
        { $unwind: "$products" },
        { $lookup: { from: "products", localField: "products.product", foreignField: "_id", as: "catalogProduct" } },
        { $unwind: { path: "$catalogProduct", preserveNullAndEmptyArrays: true } },
        { $group: { _id: { $ifNull: ["$catalogProduct.category", "Uncategorized"] }, revenue: { $sum: { $multiply: ["$products.unitPrice", "$products.quantity"] } }, units: { $sum: "$products.quantity" } } },
        { $sort: { revenue: -1 } },
        { $project: { _id: 0, category: "$_id", revenue: 1, units: 1 } },
      ]),
      User.aggregate([{ $match: dateMatch }, { $group: { _id: monthProjection, users: { $sum: 1 } } }, { $sort: monthlySort }, { $project: { _id: 0, year: "$_id.year", month: "$_id.month", users: 1 } }]),
      Store.aggregate([{ $match: dateMatch }, { $group: { _id: monthProjection, stores: { $sum: 1 } } }, { $sort: monthlySort }, { $project: { _id: 0, year: "$_id.year", month: "$_id.month", stores: 1 } }]),
    ]);

    return res.status(200).json({ success: true, analytics: { range: { from: start, to: end }, monthly, orderStatuses, categorySales, userGrowth, storeGrowth } });
  } catch (error) {
    next(error);
  }
};

export const getAdminReports = async (req, res, next) => {
  try {
    const allowedTypes = ["summary", "sales", "orders", "products", "sellers"];
    const type = String(req.query.type || "summary").toLowerCase();
    if (!allowedTypes.includes(type)) {
      return res.status(400).json({ success: false, message: `Report type must be one of: ${allowedTypes.join(", ")}.` });
    }
    const { start, end } = getDateRange(req.query);
    const dateMatch = { createdAt: { $gte: start, $lte: end } };
    const [orders, products, sellers, users, revenue] = await Promise.all([
      Order.countDocuments(dateMatch),
      Product.countDocuments(dateMatch),
      Store.countDocuments(dateMatch),
      User.countDocuments(dateMatch),
      Order.aggregate([{ $match: { ...dateMatch, paymentStatus: "Paid" } }, { $group: { _id: null, revenue: { $sum: "$grandTotal" }, platformFees: { $sum: "$platformFee" }, vendorEarnings: { $sum: "$vendorEarnings" } } }]),
    ]);
    const summary = { orders, products, sellers, users, revenue: Number(revenue[0]?.revenue || 0), platformFees: Number(revenue[0]?.platformFees || 0), vendorEarnings: Number(revenue[0]?.vendorEarnings || 0) };
    return res.status(200).json({ success: true, report: { type, range: { from: start, to: end }, summary } });
  } catch (error) {
    next(error);
  }
};
