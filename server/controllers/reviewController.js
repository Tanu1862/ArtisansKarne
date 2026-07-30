import mongoose from "mongoose";
import Review from "../models/Review.js";
import Product from "../models/Product.js";
import { getPagination } from "../utils/query.js";

export const getMyReviews = async (req, res, next) => {
  try {
    const { page, limit, skip } = getPagination(req.query);
    const filter = { user: req.user._id };
    const [reviews, totalReviews] = await Promise.all([
      Review.find(filter)
        .populate("product", "title images price discountPrice status")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Review.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      reviews,
      page,
      totalPages: Math.ceil(totalReviews / limit),
      totalReviews,
    });
  } catch (error) {
    next(error);
  }
};
import Order from "../models/Order.js";

const USER_FIELDS = "name avatar";

const isValidObjectId = (id) =>
  mongoose.Types.ObjectId.isValid(String(id || ""));

const recalculateProductRating = async (productId) => {
  const objectId = new mongoose.Types.ObjectId(productId);

  const [summary] = await Review.aggregate([
    {
      $match: {
        product: objectId,
      },
    },
    {
      $group: {
        _id: "$product",
        averageRating: {
          $avg: "$rating",
        },
        totalReviews: {
          $sum: 1,
        },
      },
    },
  ]);

  const averageRating = summary?.averageRating
    ? Number(summary.averageRating.toFixed(1))
    : 0;

  const totalReviews = summary?.totalReviews || 0;

  await Product.findByIdAndUpdate(productId, {
    ratings: averageRating,
    reviews: totalReviews,
  });
};

/**
 * Get all reviews for a product.
 */
export const getProductReviews = async (
  req,
  res,
  next
) => {
  try {
    const { productId } = req.params;

    if (!isValidObjectId(productId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product id.",
      });
    }

    const productExists = await Product.exists({
      _id: productId,
    });

    if (!productExists) {
      return res.status(404).json({
        success: false,
        message: "Product not found.",
      });
    }

    const { page, limit, skip } = getPagination(req.query);
    const filter = { product: productId };
    if (req.query.rating !== undefined) {
      const rating = Number(req.query.rating);
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        return res.status(400).json({
          success: false,
          message: "Rating must be a whole number between 1 and 5.",
        });
      }
      filter.rating = rating;
    }

    const sort = req.query.sort === "oldest"
      ? { createdAt: 1 }
      : { createdAt: -1 };
    if (req.query.sort && !["newest", "oldest"].includes(req.query.sort)) {
      return res.status(400).json({
        success: false,
        message: "Sort must be newest or oldest.",
      });
    }

    const [reviews, totalReviews] = await Promise.all([
      Review.find(filter)
        .populate("user", USER_FIELDS)
        .sort(sort)
        .skip(skip)
        .limit(limit),
      Review.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      totalReviews,
      page,
      totalPages: Math.ceil(totalReviews / limit),
      reviews,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Create a review.
 * Only users with a delivered order can review.
 */
export const createReview = async (
  req,
  res,
  next
) => {
  try {
    const { productId, rating, comment = "" } = req.body;

    if (!isValidObjectId(productId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product id.",
      });
    }

    const ratingValue = Number(rating);

    if (
      !Number.isInteger(ratingValue) ||
      ratingValue < 1 ||
      ratingValue > 5
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Rating must be a whole number between 1 and 5.",
      });
    }

    const productExists = await Product.exists({
      _id: productId,
    });

    if (!productExists) {
      return res.status(404).json({
        success: false,
        message: "Product not found.",
      });
    }

    const purchasedProduct = await Order.exists({
      buyer: req.user._id,
      "products.product": productId,
      orderStatus: "Delivered",
    });

    if (!purchasedProduct) {
      return res.status(403).json({
        success: false,
        message:
          "Only verified buyers with a delivered order can review this product.",
      });
    }

    const existingReview = await Review.exists({
      product: productId,
      user: req.user._id,
    });

    if (existingReview) {
      return res.status(409).json({
        success: false,
        message:
          "You have already reviewed this product.",
      });
    }

    const review = await Review.create({
      product: productId,
      user: req.user._id,
      rating: ratingValue,
      comment: String(comment).trim(),
    });

    await recalculateProductRating(productId);

    await review.populate("user", USER_FIELDS);

    return res.status(201).json({
      success: true,
      message: "Review created successfully.",
      review,
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message:
          "You have already reviewed this product.",
      });
    }

    next(error);
  }
};

/**
 * Update logged-in user's review.
 */
export const updateReview = async (
  req,
  res,
  next
) => {
  try {
    const reviewId = req.params.id;

    if (!isValidObjectId(reviewId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid review id.",
      });
    }

    const review = await Review.findOne({
      _id: reviewId,
      user: req.user._id,
    });

    if (!review) {
      return res.status(404).json({
        success: false,
        message:
          "Review not found or you are not authorised to update it.",
      });
    }

    if (req.body.rating !== undefined) {
      const ratingValue = Number(req.body.rating);

      if (
        !Number.isInteger(ratingValue) ||
        ratingValue < 1 ||
        ratingValue > 5
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Rating must be a whole number between 1 and 5.",
        });
      }

      review.rating = ratingValue;
    }

    if (req.body.comment !== undefined) {
      review.comment = String(req.body.comment).trim();
    }

    await review.save();
    await recalculateProductRating(review.product);

    await review.populate("user", USER_FIELDS);

    return res.status(200).json({
      success: true,
      message: "Review updated successfully.",
      review,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Delete logged-in user's review.
 */
export const deleteReview = async (
  req,
  res,
  next
) => {
  try {
    const reviewId = req.params.id;

    if (!isValidObjectId(reviewId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid review id.",
      });
    }

    const review = await Review.findOne({
      _id: reviewId,
      user: req.user._id,
    });

    if (!review) {
      return res.status(404).json({
        success: false,
        message:
          "Review not found or you are not authorised to delete it.",
      });
    }

    const productId = review.product;

    await review.deleteOne();
    await recalculateProductRating(productId);

    return res.status(200).json({
      success: true,
      message: "Review deleted successfully.",
    });
  } catch (error) {
    next(error);
  }
};
