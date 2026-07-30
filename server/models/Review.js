import mongoose from "mongoose";

const reviewSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: [true, "Product is required"],
      index: true,
    },

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User is required"],
      index: true,
    },

    rating: {
      type: Number,
      required: [true, "Rating is required"],
      min: [1, "Rating must be at least 1"],
      max: [5, "Rating cannot exceed 5"],
      validate: {
        validator(value) {
          return Number.isInteger(value);
        },
        message: "Rating must be a whole number",
      },
    },

    comment: {
      type: String,
      default: "",
      trim: true,
      maxlength: [
        1000,
        "Review comment cannot exceed 1000 characters",
      ],
    },
  },
  {
    timestamps: true,
  }
);

 
reviewSchema.index(
  {
    product: 1,
    user: 1,
  },
  {
    unique: true,
    name: "unique_product_user_review",
  }
);

 
reviewSchema.index({
  product: 1,
  createdAt: -1,
});

export default mongoose.model("Review", reviewSchema);