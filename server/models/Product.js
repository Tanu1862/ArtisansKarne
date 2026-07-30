import mongoose from "mongoose";

const productSchema = new mongoose.Schema(
  {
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
      minlength: [2, "Product title must be at least 2 characters"],
      maxlength: [150, "Product title cannot exceed 150 characters"],
    },

    description: {
      type: String,
      required: [true, "Product description is required"],
      trim: true,
      minlength: [
        10,
        "Product description must be at least 10 characters",
      ],
      maxlength: [
        5000,
        "Product description cannot exceed 5000 characters",
      ],
    },

    category: {
      type: String,
      required: [true, "Product category is required"],
      trim: true,
      index: true,
    },

    subcategory: {
      type: String,
      default: "",
      trim: true,
    },

    price: {
      type: Number,
      required: [true, "Product price is required"],
      min: [0, "Product price cannot be negative"],
    },

    discountPrice: {
      type: Number,
      default: undefined,
      min: [0, "Discount price cannot be negative"],
    },

    discount: {
      type: Number,
      default: 0,
      min: [0, "Discount cannot be negative"],
      max: [100, "Discount cannot exceed 100 percent"],
    },

    images: {
      type: [
        {
          type: String,
          trim: true,
        },
      ],
      default: [],
      validate: {
        validator(images) {
          return images.length <= 5;
        },
        message: "Maximum 5 product images are allowed",
      },
    },

    stock: {
      type: Number,
      default: 0,
      min: [0, "Stock cannot be negative"],
    },

    sku: {
      type: String,
      default: undefined,
      trim: true,
      uppercase: true,
      unique: true,
      sparse: true,
    },

    weight: {
      type: Number,
      default: undefined,
      min: [0, "Weight cannot be negative"],
    },

    dimensions: {
      type: String,
      default: "",
      trim: true,
    },

    tags: {
      type: [
        {
          type: String,
          trim: true,
          lowercase: true,
        },
      ],
      default: [],
    },

    status: {
      type: String,
      enum: {
        values: ["Active", "Draft", "Inactive"],
        message: "Invalid product status",
      },
      default: "Active",
      index: true,
    },

    isFeatured: {
      type: Boolean,
      default: false,
      index: true,
    },

    ratings: {
      type: Number,
      default: 0,
      min: [0, "Rating cannot be less than 0"],
      max: [5, "Rating cannot exceed 5"],
    },

    reviews: {
      type: Number,
      default: 0,
      min: [0, "Review count cannot be negative"],
    },
  },
  {
    timestamps: true,
  }
);

productSchema.index({
  title: "text",
  description: "text",
});

productSchema.pre("validate", function normalizeEmptyValues() {
  if (typeof this.sku === "string" && !this.sku.trim()) {
    this.sku = undefined;
  }

  if (this.discountPrice === null || this.discountPrice === "") {
    this.discountPrice = undefined;
  }

  if (this.weight === null || this.weight === "") {
    this.weight = undefined;
  }

});

productSchema.pre("validate", function validateDiscountPrice() {
  if (
    this.discountPrice !== undefined &&
    this.discountPrice > this.price
  ) {
    throw new Error(
      "Discount price cannot be greater than the regular price"
    );
  }
});

export default mongoose.model("Product", productSchema);
