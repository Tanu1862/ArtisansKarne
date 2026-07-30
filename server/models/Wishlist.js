import mongoose from "mongoose";

const wishlistSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User is required"],
      unique: true,
    },

    products: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Product",
        },
      ],
      default: [],
      validate: {
        validator(products) {
          const productIds = products
            .filter(Boolean)
            .map((productId) => productId.toString());

          return new Set(productIds).size === productIds.length;
        },
        message: "Duplicate products are not allowed in the wishlist.",
      },
    },
  },
  {
    timestamps: true,
  }
);

/*
 * One user can have only one wishlist.
 * `unique: true` already creates the required index.
 */
wishlistSchema.index(
  { user: 1 },
  {
    unique: true,
    name: "unique_user_wishlist",
  }
);

wishlistSchema.methods.hasProduct = function hasProduct(productId) {
  if (!productId) {
    return false;
  }

  return this.products.some(
    (existingProductId) =>
      existingProductId?.toString() === productId.toString()
  );
};

wishlistSchema.methods.getTotalProducts =
  function getTotalProducts() {
    return this.products.length;
  };

export default mongoose.model("Wishlist", wishlistSchema);