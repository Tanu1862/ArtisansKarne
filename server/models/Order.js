import mongoose from "mongoose";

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

const statusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, enum: ORDER_STATUSES, required: true },
    changedAt: { type: Date, default: Date.now },
    note: { type: String, trim: true, maxlength: 300, default: "" },
  },
  { _id: false }
);

const itemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: [true, "Product is required"],
    },

    seller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Seller is required"],
      index: true,
    },

    title: {
      type: String,
      required: [true, "Product title is required"],
      trim: true,
      maxlength: [200, "Product title cannot exceed 200 characters"],
    },

    image: {
      type: String,
      default: "",
      trim: true,
    },

    unitPrice: {
      type: Number,
      required: [true, "Unit price is required"],
      min: [0, "Unit price cannot be negative"],
    },

    quantity: {
      type: Number,
      required: [true, "Quantity is required"],
      min: [1, "Quantity must be at least 1"],
      validate: {
        validator: Number.isInteger,
        message: "Quantity must be a whole number",
      },
    },

    status: {
      type: String,
      enum: {
        values: ORDER_STATUSES,
        message: "Invalid order item status",
      },
      default: "Pending",
    },
  },
  {
    _id: true,
  }
);

const addressSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, "Full name is required"],
      trim: true,
      maxlength: [120, "Full name cannot exceed 120 characters"],
    },

    phone: {
      type: String,
      required: [true, "Phone number is required"],
      trim: true,
      maxlength: [30, "Phone number cannot exceed 30 characters"],
    },

    address: {
      type: String,
      required: [true, "Address is required"],
      trim: true,
      maxlength: [300, "Address cannot exceed 300 characters"],
    },

    city: {
      type: String,
      required: [true, "City is required"],
      trim: true,
      maxlength: [100, "City cannot exceed 100 characters"],
    },

    state: {
      type: String,
      default: "",
      trim: true,
      maxlength: [100, "State cannot exceed 100 characters"],
    },

    pincode: {
      type: String,
      required: [true, "Pincode is required"],
      trim: true,
      maxlength: [20, "Pincode cannot exceed 20 characters"],
    },

    country: {
      type: String,
      required: [true, "Country is required"],
      trim: true,
      maxlength: [100, "Country cannot exceed 100 characters"],
    },
  },
  {
    _id: false,
  }
);

const orderSchema = new mongoose.Schema(
  {
    buyer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Buyer is required"],
      index: true,
    },

    products: {
      type: [itemSchema],
      required: true,
      validate: {
        validator: (items) =>
          Array.isArray(items) && items.length > 0,
        message: "At least one order item is required",
      },
    },

    shippingAddress: {
      type: addressSchema,
      required: [true, "Shipping address is required"],
    },

    billingAddress: {
      type: addressSchema,
      required: [true, "Billing address is required"],
    },

    subtotal: {
      type: Number,
      required: [true, "Subtotal is required"],
      min: [0, "Subtotal cannot be negative"],
    },

    tax: {
      type: Number,
      required: [true, "Tax is required"],
      min: [0, "Tax cannot be negative"],
    },

    shippingFee: {
      type: Number,
      required: [true, "Shipping fee is required"],
      min: [0, "Shipping fee cannot be negative"],
    },

    discount: {
      type: Number,
      default: 0,
      min: [0, "Discount cannot be negative"],
    },

    platformFee: {
      type: Number,
      default: 0,
      min: [0, "Platform fee cannot be negative"],
    },

    vendorEarnings: {
      type: Number,
      default: 0,
      min: [0, "Vendor earnings cannot be negative"],
    },

    grandTotal: {
      type: Number,
      required: [true, "Grand total is required"],
      min: [0, "Grand total cannot be negative"],
    },

    currency: {
      type: String,
      trim: true,
      lowercase: true,
      minlength: 3,
      maxlength: 3,
      default: "usd",
    },

    paymentMethod: {
      type: String,
      enum: ["Stripe", "COD"],
      default: "Stripe",
    },

    paymentStatus: {
      type: String,
      enum: {
        values: PAYMENT_STATUSES,
        message: "Invalid payment status",
      },
      default: "Pending",
      index: true,
    },

    paymentIntentId: {
      type: String,
      default: undefined,
      unique: true,
      sparse: true,
      index: true,
      trim: true,
    },

    transactionId: {
      type: String,
      default: "",
      index: true,
      trim: true,
    },

    paidAt: {
      type: Date,
      default: null,
    },

    shippedAt: {
      type: Date,
      default: null,
    },

    refundedAt: {
      type: Date,
      default: null,
    },

    orderStatus: {
      type: String,
      enum: {
        values: ORDER_STATUSES,
        message: "Invalid order status",
      },
      default: "Pending",
      index: true,
    },

    deliveredAt: {
      type: Date,
      default: null,
    },

    cancelledAt: {
      type: Date,
      default: null,
    },

    cancellationReason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },

    statusHistory: {
      type: [statusHistorySchema],
      default: [],
    },

    checkoutKey: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
      select: false,
      maxlength: 100,
    },

    stockDeducted: {
      type: Boolean,
      default: false,
    },

    paymentFinalizing: {
      type: Boolean,
      default: false,
      select: false,
    },

    paymentFinalizingAt: {
      type: Date,
      default: null,
      select: false,
    },
  },
  {
    timestamps: true,
  }
);

orderSchema.index({
  buyer: 1,
  createdAt: -1,
});

orderSchema.index({
  "products.seller": 1,
  createdAt: -1,
});

orderSchema.index({
  orderStatus: 1,
  createdAt: -1,
});

orderSchema.index({
  paymentStatus: 1,
  createdAt: -1,
});

orderSchema.pre("validate", function validateTotals() {
  const subtotal = Number(this.subtotal || 0);
  const tax = Number(this.tax || 0);
  const shippingFee = Number(this.shippingFee || 0);
  const discount = Number(this.discount || 0);

  const expectedGrandTotal = Number(
    Math.max(
      subtotal + tax + shippingFee - discount,
      0
    ).toFixed(2)
  );

  const actualGrandTotal = Number(
    Number(this.grandTotal || 0).toFixed(2)
  );

  if (
    Number.isFinite(actualGrandTotal) &&
    Math.abs(expectedGrandTotal - actualGrandTotal) > 0.01
  ) {
    throw new Error(
      "Grand total does not match subtotal, tax, shipping fee and discount"
    );
  }
});

orderSchema.pre("save", function syncOrderDates() {
  if (this.isModified("paymentStatus")) {
    if (this.paymentStatus === "Paid" && !this.paidAt) {
      this.paidAt = new Date();
    }

    if (this.paymentStatus !== "Paid") {
      this.paidAt = null;
    }

    if (this.paymentStatus === "Refunded") {
      this.refundedAt = this.refundedAt || new Date();
    } else {
      this.refundedAt = null;
    }
  }

  if (this.isModified("orderStatus")) {
    const latestStatus = this.statusHistory.at(-1)?.status;
    if (latestStatus !== this.orderStatus) {
      this.statusHistory.push({
        status: this.orderStatus,
        changedAt: new Date(),
      });
    }
    if (
      ["Shipped", "Delivered"].includes(this.orderStatus) &&
      !this.shippedAt
    ) {
      this.shippedAt = new Date();
    }

    if (
      !["Shipped", "Delivered"].includes(this.orderStatus)
    ) {
      this.shippedAt = null;
    }

    if (this.orderStatus === "Delivered") {
      this.deliveredAt = this.deliveredAt || new Date();
      this.cancelledAt = null;
    } else if (this.orderStatus === "Cancelled") {
      this.cancelledAt = this.cancelledAt || new Date();
      this.deliveredAt = null;
    } else {
      this.deliveredAt = null;
      this.cancelledAt = null;
    }
  }
});

export default mongoose.model("Order", orderSchema);
