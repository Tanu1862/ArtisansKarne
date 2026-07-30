import mongoose from "mongoose";
import Product from "../models/Product.js";
import { safeSearchPattern } from "../utils/query.js";

const normalizeTags = (tags) => {
  if (Array.isArray(tags)) {
    return tags
      .map((tag) => String(tag).trim())
      .filter(Boolean);
  }

  if (typeof tags === "string") {
    return tags
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean);
  }

  return [];
};

const normalizeImages = (images) => {
  const values = Array.isArray(images) ? images : images ? [images] : [];

  return values
    .map((image) => {
      if (typeof image === "string") {
        return image.trim();
      }

      if (image && typeof image.url === "string") {
        return image.url.trim();
      }

      return "";
    })
    .filter(Boolean);
};

const validStatuses = new Set(['Active', 'Draft', 'Inactive']);
const validateProductNumbers = ({ price, stock, discount, images, status }) => {
  const numericPrice = Number(price);
  const numericStock = Number(stock ?? 0);
  const numericDiscount = Number(discount ?? 0);
  if (!Number.isFinite(numericPrice) || numericPrice < 0) return 'Price must be a valid non-negative number.';
  if (!Number.isFinite(numericStock) || numericStock < 0) return 'Stock must be a valid non-negative number.';
  if (!Number.isFinite(numericDiscount) || numericDiscount < 0 || numericDiscount > 100) return 'Discount must be between 0 and 100.';
  if (images.length > 5) return 'Maximum 5 product images are allowed.';
  if (status && !validStatuses.has(status)) return 'Product status must be Active, Draft, or Inactive.';
  return null;
};

/**
 * Public: get all products.
 * Supports search, category, status and pagination.
 */
export const getProducts = async (req, res, next) => {
  try {
    const {
      search = "",
      category,
      subcategory,
      seller,
      minPrice,
      maxPrice,
      minRating,
      availability,
      featured,
      sort = 'newest',
      page = 1,
      limit = 12,
    } = req.query;

    // This is the public catalogue: drafts and inactive products must never
    // be exposed merely by passing a query-string status value.
    const query = { status: "Active" };

    const searchPattern = safeSearchPattern(search);
    if (searchPattern) {
      query.$or = [
        {
          title: {
            $regex: searchPattern,
            $options: "i",
          },
        },
        {
          description: {
            $regex: searchPattern,
            $options: "i",
          },
        },
      ];
    }

    if (category) query.category = String(category).trim();
    if (subcategory) query.subcategory = String(subcategory).trim();
    if (seller) {
      if (!mongoose.Types.ObjectId.isValid(seller)) {
        return res.status(400).json({
          success: false,
          message: "Invalid seller id.",
        });
      }
      query.seller = seller;
    }

    const price = {};
    if (minPrice !== undefined && minPrice !== '') {
      const value = Number(minPrice);
      if (!Number.isFinite(value) || value < 0) return res.status(400).json({ success: false, message: 'Minimum price must be a non-negative number.' });
      price.$gte = value;
    }
    if (maxPrice !== undefined && maxPrice !== '') {
      const value = Number(maxPrice);
      if (!Number.isFinite(value) || value < 0) return res.status(400).json({ success: false, message: 'Maximum price must be a non-negative number.' });
      price.$lte = value;
    }
    if (price.$gte !== undefined && price.$lte !== undefined && price.$gte > price.$lte) return res.status(400).json({ success: false, message: 'Minimum price cannot exceed maximum price.' });
    if (Object.keys(price).length) query.price = price;

    if (minRating !== undefined && minRating !== '') {
      const value = Number(minRating);
      if (!Number.isFinite(value) || value < 0 || value > 5) return res.status(400).json({ success: false, message: 'Rating must be between 0 and 5.' });
      query.ratings = { $gte: value };
    }
    if (availability === 'in-stock') query.stock = { $gt: 0 };
    if (featured !== undefined && featured !== '') {
      if (!["true", "false"].includes(String(featured).toLowerCase())) {
        return res.status(400).json({
          success: false,
          message: "Featured must be true or false.",
        });
      }
      query.isFeatured = String(featured).toLowerCase() === "true";
    }

    const sortMap = {
      newest: { createdAt: -1 },
      popular: { reviews: -1, ratings: -1, createdAt: -1 },
      rating: { ratings: -1, reviews: -1, createdAt: -1 },
      'price-asc': { price: 1, createdAt: -1 },
      'price-desc': { price: -1, createdAt: -1 },
    };
    if (!sortMap[sort]) return res.status(400).json({ success: false, message: 'Invalid product sort option.' });

    const currentPage = Math.max(Number.parseInt(page, 10) || 1, 1);
    const pageLimit = Math.min(
      Math.max(Number.parseInt(limit, 10) || 12, 1),
      100
    );
    const skip = (currentPage - 1) * pageLimit;

    const [products, total] = await Promise.all([
      Product.find(query)
        .populate("seller", "name email")
        .sort(sortMap[sort])
        .skip(skip)
        .limit(pageLimit),
      Product.countDocuments(query),
    ]);

    return res.status(200).json({
      success: true,
      products,
      page: currentPage,
      pages: Math.ceil(total / pageLimit),
      total,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * Public: get one product.
 */
export const getProductById = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product id.",
      });
    }

    const product = await Product.findById(req.params.id).populate(
      "seller",
      "name email"
    );

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found.",
      });
    }

    return res.status(200).json(product);
  } catch (error) {
    return next(error);
  }
};

/**
 * Seller/Admin: get logged-in seller products.
 */
export const getSellerProducts = async (req, res, next) => {
  try {
    if (
      req.user.role === "admin" &&
      req.query.seller &&
      !mongoose.Types.ObjectId.isValid(req.query.seller)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid seller id.",
      });
    }

    const query =
      req.user.role === "admin" && req.query.seller
        ? { seller: req.query.seller }
        : { seller: req.user._id };

    const products = await Product.find(query)
      .populate("seller", "name email")
      .sort({ createdAt: -1 });

    return res.status(200).json(products);
  } catch (error) {
    return next(error);
  }
};

/**
 * Seller/Admin: create product.
 */
export const addProduct = async (req, res, next) => {
  try {
    const {
      title,
      description,
      category,
      subcategory,
      price,
      discountPrice,
      discount,
      images,
      stock,
      sku,
      weight,
      dimensions,
      tags,
      status,
    } = req.body;

    if (
      !title?.trim() ||
      !description?.trim() ||
      !category ||
      price === undefined ||
      price === ""
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Title, description, category and price are required.",
      });
    }

    const normalizedImages = normalizeImages(images);
    const validationMessage = validateProductNumbers({ price, stock, discount, images: normalizedImages, status: status || 'Active' });
    if (validationMessage) return res.status(400).json({ success: false, message: validationMessage });
    const numericPrice = Number(price);
    const numericStock = Number(stock || 0);
    const numericDiscount = Number(discount || 0);

    const product = await Product.create({
      seller: req.user._id,
      title: title.trim(),
      description: description.trim(),
      category,
      subcategory: subcategory?.trim() || "",
      price: numericPrice,
      discountPrice:
        discountPrice === undefined || discountPrice === ""
          ? undefined
          : Number(discountPrice),
      discount: Number.isNaN(numericDiscount)
        ? 0
        : numericDiscount,
      images: normalizedImages,
      stock: numericStock,
      sku: sku?.trim() || undefined,
      weight:
        weight === undefined || weight === ""
          ? undefined
          : Number(weight),
      dimensions: dimensions?.trim() || "",
      tags: normalizeTags(tags),
      status: status || "Active",
    });

    const populatedProduct = await product.populate(
      "seller",
      "name email"
    );

    return res.status(201).json(populatedProduct);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A product with this SKU already exists.",
      });
    }

    return next(error);
  }
};

/**
 * Seller/Admin: update product.
 */
export const updateProduct = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product id.",
      });
    }

    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found.",
      });
    }

    const isOwner =
      product.seller.toString() === req.user._id.toString();
    const isAdmin = req.user.role === "admin";

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: "You cannot update this product.",
      });
    }

    const textFields = [
      "title",
      "description",
      "category",
      "subcategory",
      "sku",
      "dimensions",
      "status",
    ];

    textFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        product[field] =
          typeof req.body[field] === "string"
            ? req.body[field].trim()
            : req.body[field];
      }
    });

    const numberFields = [
      "price",
      "discountPrice",
      "discount",
      "stock",
      "weight",
    ];

    numberFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        product[field] =
          req.body[field] === ""
            ? undefined
            : Number(req.body[field]);
      }
    });

    if (req.body.images !== undefined) {
      product.images = normalizeImages(req.body.images);
    }

    if (req.body.tags !== undefined) {
      product.tags = normalizeTags(req.body.tags);
    }

    const validationMessage = validateProductNumbers({
      price: product.price,
      stock: product.stock,
      discount: product.discount,
      images: product.images,
      status: product.status,
    });
    if (validationMessage) return res.status(400).json({ success: false, message: validationMessage });

    await product.save();

    const updatedProduct = await product.populate(
      "seller",
      "name email"
    );

    return res.status(200).json(updatedProduct);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A product with this SKU already exists.",
      });
    }

    return next(error);
  }
};

/**
 * Seller/Admin: delete product.
 */
export const deleteProduct = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product id.",
      });
    }

    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found.",
      });
    }

    const isOwner =
      product.seller.toString() === req.user._id.toString();
    const isAdmin = req.user.role === "admin";

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: "You cannot delete this product.",
      });
    }

    await product.deleteOne();

    return res.status(200).json({
      success: true,
      message: "Product deleted successfully.",
    });
  } catch (error) {
    return next(error);
  }
};
