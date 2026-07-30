import mongoose from "mongoose";
import Wishlist from "../models/Wishlist.js";
import Product from "../models/Product.js";

const PRODUCT_FIELDS =
  "title price discountPrice stock images seller ratings status";

const isValidObjectId = (id) =>
  mongoose.Types.ObjectId.isValid(String(id || ""));

const loadWishlist = async (userId) =>
  Wishlist.findOne({ user: userId }).populate({
    path: "products",
    select: PRODUCT_FIELDS,
  });

const formatWishlist = (wishlist, userId) => {
  if (!wishlist) {
    return {
      user: userId,
      products: [],
      totalProducts: 0,
    };
  }

  const data = wishlist.toObject
    ? wishlist.toObject()
    : wishlist;

  data.products = Array.isArray(data.products)
    ? data.products.filter(Boolean)
    : [];

  data.totalProducts = data.products.length;

  return data;
};

/**
 * Get logged-in user's wishlist.
 */
export const getWishlist = async (req, res, next) => {
  try {
    const wishlist = await loadWishlist(req.user._id);

    return res.status(200).json({
      success: true,
      wishlist: formatWishlist(
        wishlist,
        req.user._id
      ),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Add product to wishlist.
 */
export const addToWishlist = async (
  req,
  res,
  next
) => {
  try {
    const { productId } = req.body;

    if (!isValidObjectId(productId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product id.",
      });
    }

    const product = await Product.findOne({
      _id: productId,
      status: "Active",
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product is not available.",
      });
    }

    const existingWishlist = await Wishlist.findOne({
      user: req.user._id,
    });

    const alreadyExists =
      existingWishlist?.products?.some(
        (id) =>
          id.toString() === productId.toString()
      );

    if (alreadyExists) {
      return res.status(200).json({
        success: true,
        message:
          "Product is already in your wishlist.",
        wishlist: formatWishlist(
          await loadWishlist(req.user._id),
          req.user._id
        ),
      });
    }

    await Wishlist.findOneAndUpdate(
      {
        user: req.user._id,
      },
      {
        $addToSet: {
          products: productId,
        },
      },
      {
        upsert: true,
        new: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    );

    return res.status(201).json({
      success: true,
      message: "Product added to wishlist.",
      wishlist: formatWishlist(
        await loadWishlist(req.user._id),
        req.user._id
      ),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Remove product from wishlist.
 */
export const removeFromWishlist = async (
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

    const wishlist = await Wishlist.findOne({
      user: req.user._id,
    });

    if (!wishlist) {
      return res.status(404).json({
        success: false,
        message: "Wishlist not found.",
      });
    }

    const productExists = wishlist.products.some(
      (id) =>
        id.toString() === productId.toString()
    );

    if (!productExists) {
      return res.status(404).json({
        success: false,
        message:
          "Product is not present in your wishlist.",
      });
    }

    wishlist.products.pull(productId);

    await wishlist.save();

    return res.status(200).json({
      success: true,
      message:
        "Product removed from wishlist.",
      wishlist: formatWishlist(
        await loadWishlist(req.user._id),
        req.user._id
      ),
    });
  } catch (error) {
    next(error);
  }
};