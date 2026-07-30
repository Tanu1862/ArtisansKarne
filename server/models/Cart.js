import mongoose from "mongoose";

const cartItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: [true, "Product is required"],
    },

    quantity: {
      type: Number,
      required: [true, "Quantity is required"],
      default: 1,
      min: [1, "Quantity must be at least 1"],
      validate: {
        validator(value) {
          return Number.isInteger(value);
        },
        message: "Quantity must be a whole number",
      },
    },
  },
  {
    _id: true,
  }
);

const cartSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User is required"],
      unique: true,
      index: true,
    },

    items: {
      type: [cartItemSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

cartSchema.pre("validate", function validateDuplicateProducts() {
  const productIds = this.items.map((item) =>
    item.product?.toString()
  );

  const uniqueProductIds = new Set(productIds);

  if (uniqueProductIds.size !== productIds.length) {
    throw new Error(
      "The same product cannot appear multiple times in the cart"
    );
  }
});

cartSchema.methods.getTotalItems = function getTotalItems() {
  return this.items.reduce(
    (total, item) => total + Number(item.quantity || 0),
    0
  );
};

cartSchema.methods.removeUnavailableItems =
  function removeUnavailableItems() {
    this.items = this.items.filter(
      (item) => item.product && item.quantity > 0
    );

    return this;
  };

cartSchema.index(
  {
    user: 1,
    "items.product": 1,
  },
  {
    name: "cart_user_product_index",
  }
);

export default mongoose.model("Cart", cartSchema);
