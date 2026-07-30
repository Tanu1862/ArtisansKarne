import mongoose from "mongoose";
import Coupon from "../models/Coupon.js";

const DISCOUNT_TYPES = ["percentage", "fixed"];

const isValidObjectId = (id) =>
  mongoose.Types.ObjectId.isValid(String(id || ""));

const normaliseCode = (code) =>
  String(code || "").trim().toUpperCase();

const parseOptionalNumber = (value) => {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  const parsedValue = Number(value);

  return Number.isFinite(parsedValue) ? parsedValue : NaN;
};

const parseBoolean = (value, defaultValue = true) => {
  if (value === undefined) {
    return defaultValue;
  }

  if (typeof value === "boolean") {
    return value;
  }

  if (typeof value === "string") {
    return value.toLowerCase() === "true";
  }

  return Boolean(value);
};

const validateCouponValues = ({
  discountType,
  discountValue,
  minimumOrderAmount,
  maximumDiscountAmount,
  usageLimit,
  expiresAt,
  validateExpiry = true,
}) => {
  if (
    discountType !== undefined &&
    !DISCOUNT_TYPES.includes(discountType)
  ) {
    return "Discount type must be percentage or fixed.";
  }

  if (discountValue !== undefined) {
    const value = Number(discountValue);

    if (!Number.isFinite(value) || value <= 0) {
      return "Discount value must be greater than zero.";
    }

    if (discountType === "percentage" && value > 100) {
      return "Percentage discount cannot be greater than 100.";
    }
  }

  if (minimumOrderAmount !== undefined) {
    const value = Number(minimumOrderAmount);

    if (!Number.isFinite(value) || value < 0) {
      return "Minimum order amount cannot be negative.";
    }
  }

  if (
    maximumDiscountAmount !== undefined &&
    maximumDiscountAmount !== null &&
    maximumDiscountAmount !== ""
  ) {
    const value = Number(maximumDiscountAmount);

    if (!Number.isFinite(value) || value < 0) {
      return "Maximum discount amount cannot be negative.";
    }
  }

  if (
    usageLimit !== undefined &&
    usageLimit !== null &&
    usageLimit !== ""
  ) {
    const value = Number(usageLimit);

    if (
      !Number.isInteger(value) ||
      value < 1
    ) {
      return "Usage limit must be a whole number of at least 1.";
    }
  }

  if (expiresAt !== undefined) {
    const expiryDate = new Date(expiresAt);

    if (Number.isNaN(expiryDate.getTime())) {
      return "Invalid expiry date.";
    }

    if (validateExpiry && expiryDate <= new Date()) {
      return "Expiry date must be in the future.";
    }
  }

  return null;
};

export const getCoupons = async (req, res, next) => {
  try {
    const coupons = await Coupon.find().sort({
      createdAt: -1,
    });

    return res.status(200).json({
      success: true,
      count: coupons.length,
      coupons,
    });
  } catch (error) {
    next(error);
  }
};

export const createCoupon = async (req, res, next) => {
  try {
    const {
      code,
      discountType,
      discountValue,
      minimumOrderAmount = 0,
      maximumDiscountAmount,
      usageLimit,
      expiresAt,
      isActive,
    } = req.body;

    if (
      !code ||
      !discountType ||
      discountValue === undefined ||
      !expiresAt
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Code, discount type, discount value and expiry date are required.",
      });
    }

    const normalisedCode = normaliseCode(code);

    if (!normalisedCode) {
      return res.status(400).json({
        success: false,
        message: "Coupon code is required.",
      });
    }

    const validationError = validateCouponValues({
      discountType,
      discountValue,
      minimumOrderAmount,
      maximumDiscountAmount,
      usageLimit,
      expiresAt,
    });

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    const existingCoupon = await Coupon.exists({
      code: normalisedCode,
    });

    if (existingCoupon) {
      return res.status(409).json({
        success: false,
        message: "Coupon code already exists.",
      });
    }

    const coupon = await Coupon.create({
      code: normalisedCode,
      discountType,
      discountValue: Number(discountValue),
      minimumOrderAmount: Number(minimumOrderAmount),
      maximumDiscountAmount: parseOptionalNumber(
        maximumDiscountAmount
      ),
      usageLimit: parseOptionalNumber(usageLimit),
      expiresAt: new Date(expiresAt),
      isActive: parseBoolean(isActive, true),
    });

    return res.status(201).json({
      success: true,
      message: "Coupon created successfully.",
      coupon,
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Coupon code already exists.",
      });
    }

    next(error);
  }
};

export const updateCoupon = async (req, res, next) => {
  try {
    const couponId = req.params.id;

    if (!isValidObjectId(couponId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid coupon id.",
      });
    }

    const coupon = await Coupon.findById(couponId);

    if (!coupon) {
      return res.status(404).json({
        success: false,
        message: "Coupon not found.",
      });
    }

    const {
      code,
      discountType,
      discountValue,
      minimumOrderAmount,
      maximumDiscountAmount,
      usageLimit,
      expiresAt,
      isActive,
    } = req.body;

    const nextDiscountType =
      discountType ?? coupon.discountType;

    const nextDiscountValue =
      discountValue !== undefined
        ? discountValue
        : coupon.discountValue;

    const validationError = validateCouponValues({
      discountType: nextDiscountType,
      discountValue: nextDiscountValue,
      minimumOrderAmount,
      maximumDiscountAmount,
      usageLimit,
      expiresAt,
    });

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    if (code !== undefined) {
      const normalisedCode = normaliseCode(code);

      if (!normalisedCode) {
        return res.status(400).json({
          success: false,
          message: "Coupon code cannot be empty.",
        });
      }

      const duplicateCoupon = await Coupon.exists({
        _id: {
          $ne: coupon._id,
        },
        code: normalisedCode,
      });

      if (duplicateCoupon) {
        return res.status(409).json({
          success: false,
          message: "Coupon code already exists.",
        });
      }

      coupon.code = normalisedCode;
    }

    if (discountType !== undefined) {
      coupon.discountType = discountType;
    }

    if (discountValue !== undefined) {
      coupon.discountValue = Number(discountValue);
    }

    if (minimumOrderAmount !== undefined) {
      coupon.minimumOrderAmount =
        Number(minimumOrderAmount);
    }

    if (maximumDiscountAmount !== undefined) {
      coupon.maximumDiscountAmount =
        parseOptionalNumber(maximumDiscountAmount);
    }

    if (usageLimit !== undefined) {
      coupon.usageLimit =
        parseOptionalNumber(usageLimit);
    }

    if (expiresAt !== undefined) {
      coupon.expiresAt = new Date(expiresAt);
    }

    if (isActive !== undefined) {
      coupon.isActive = parseBoolean(
        isActive,
        coupon.isActive
      );
    }

    await coupon.save();

    return res.status(200).json({
      success: true,
      message: "Coupon updated successfully.",
      coupon,
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Coupon code already exists.",
      });
    }

    next(error);
  }
};

export const deleteCoupon = async (req, res, next) => {
  try {
    const couponId = req.params.id;

    if (!isValidObjectId(couponId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid coupon id.",
      });
    }

    const coupon = await Coupon.findById(couponId);

    if (!coupon) {
      return res.status(404).json({
        success: false,
        message: "Coupon not found.",
      });
    }

    await coupon.deleteOne();

    return res.status(200).json({
      success: true,
      message: "Coupon deleted successfully.",
    });
  } catch (error) {
    next(error);
  }
};

export const applyCoupon = async (req, res, next) => {
  try {
    const { code, orderAmount } = req.body;

    if (!code || orderAmount === undefined) {
      return res.status(400).json({
        success: false,
        message:
          "Coupon code and order amount are required.",
      });
    }

    const amount = Number(orderAmount);

    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({
        success: false,
        message:
          "Order amount must be greater than zero.",
      });
    }

    const coupon = await Coupon.findOne({
      code: normaliseCode(code),
    });

    if (!coupon) {
      return res.status(404).json({
        success: false,
        message: "Invalid coupon code.",
      });
    }

    if (!coupon.isActive) {
      return res.status(400).json({
        success: false,
        message: "Coupon is inactive.",
      });
    }

    if (coupon.expiresAt <= new Date()) {
      return res.status(400).json({
        success: false,
        message: "Coupon has expired.",
      });
    }

    if (
      coupon.usageLimit !== null &&
      coupon.usedCount >= coupon.usageLimit
    ) {
      return res.status(400).json({
        success: false,
        message: "Coupon usage limit reached.",
      });
    }

    if (amount < coupon.minimumOrderAmount) {
      return res.status(400).json({
        success: false,
        message: `Minimum order amount is ${coupon.minimumOrderAmount}.`,
      });
    }

    let discountAmount;

    if (coupon.discountType === "percentage") {
      discountAmount =
        (amount * coupon.discountValue) / 100;

      if (
        coupon.maximumDiscountAmount !== null &&
        discountAmount >
          coupon.maximumDiscountAmount
      ) {
        discountAmount =
          coupon.maximumDiscountAmount;
      }
    } else {
      discountAmount = coupon.discountValue;
    }

    discountAmount = Math.min(
      discountAmount,
      amount
    );

    discountAmount = Number(
      discountAmount.toFixed(2)
    );

    const finalAmount = Number(
      (amount - discountAmount).toFixed(2)
    );

    return res.status(200).json({
      success: true,
      message: "Coupon applied successfully.",
      coupon: {
        id: coupon._id,
        code: coupon.code,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        minimumOrderAmount:
          coupon.minimumOrderAmount,
        maximumDiscountAmount:
          coupon.maximumDiscountAmount,
      },
      discountAmount,
      finalAmount,
    });
  } catch (error) {
    next(error);
  }
};