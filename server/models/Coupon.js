import mongoose from "mongoose";

const couponSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: [true, "Coupon code is required"],
      unique: true,
      trim: true,
      uppercase: true,
    },

    discountType: {
      type: String,
      enum: ["percentage", "fixed"],
      required: true,
    },

    discountValue: {
      type: Number,
      required: true,
      min: [0, "Discount value cannot be negative"],
    },

    minimumOrderAmount: {
      type: Number,
      default: 0,
      min: [0, "Minimum order amount cannot be negative"],
    },

    maximumDiscountAmount: {
      type: Number,
      default: null,
      min: [0, "Maximum discount cannot be negative"],
    },

    usageLimit: {
      type: Number,
      default: null,
      min: [1, "Usage limit must be at least 1"],
    },

    usedCount: {
      type: Number,
      default: 0,
      min: 0,
    },

    expiresAt: {
      type: Date,
      required: [true, "Expiry date is required"],
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

/*
 * Indexes
 */
 

/*
 * Validate percentage discount
 */
couponSchema.pre("validate", function () {
  if (
    this.discountType === "percentage" &&
    this.discountValue > 100
  ) {
    throw new Error("Percentage discount cannot exceed 100.");
  }
});

/*
 * Check if coupon is expired
 */
couponSchema.methods.isExpired = function () {
  return this.expiresAt.getTime() < Date.now();
};

/*
 * Check if coupon can still be used
 */
couponSchema.methods.canBeUsed = function () {
  if (!this.isActive) return false;

  if (this.isExpired()) return false;

  if (
    this.usageLimit !== null &&
    this.usedCount >= this.usageLimit
  ) {
    return false;
  }

  return true;
};

export default mongoose.model("Coupon", couponSchema);
