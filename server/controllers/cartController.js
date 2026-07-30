import mongoose from "mongoose";
import Cart from "../models/Cart.js";
import Product from "../models/Product.js";

const PRODUCT_FIELDS =
  "title price discountPrice stock images seller status";

const isValidObjectId = (id) =>
  mongoose.Types.ObjectId.isValid(String(id || ""));

const getPopulatedCart = async (userId) =>
  Cart.findOne({ user: userId }).populate({
    path: "items.product",
    select: PRODUCT_FIELDS,
  });

const formatCart = (cart, userId) => {
  if (!cart) {
    return {
      user: userId,
      items: [],
      totalItems: 0,
      subtotal: 0,
    };
  }

  const cartObject = cart.toObject
    ? cart.toObject()
    : cart;

  const validItems = cartObject.items.filter(
    (item) => item.product
  );

  const totalItems = validItems.reduce(
    (total, item) => total + Number(item.quantity || 0),
    0
  );

  const subtotal = Number(
    validItems
      .reduce((total, item) => {
        const product = item.product;

        const unitPrice =
          product.discountPrice !== undefined &&
          product.discountPrice !== null
            ? Number(product.discountPrice)
            : Number(product.price || 0);

        return total + unitPrice * Number(item.quantity || 0);
      }, 0)
      .toFixed(2)
  );

  return {
    ...cartObject,
    items: validItems,
    totalItems,
    subtotal,
  };
};

const sendCartResponse = async (
  res,
  userId,
  statusCode = 200,
  message
) => {
  const cart = await getPopulatedCart(userId);

  return res.status(statusCode).json({
    success: true,
    ...(message && { message }),
    cart: formatCart(cart, userId),
  });
};

/**
 * Get logged-in user's cart.
 */
export const getCart = async (req, res, next) => {
  try {
    const cart = await getPopulatedCart(req.user._id);

    return res.json({
      success: true,
      cart: formatCart(cart, req.user._id),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Add product to cart.
 */
export const addToCart = async (req, res, next) => {
  try {
    const { productId, quantity = 1 } = req.body;

    const numericQuantity = Number(quantity);

    if (!isValidObjectId(productId)) {
      return res.status(400).json({
        success: false,
        message: "A valid product id is required.",
      });
    }

    if (
      !Number.isInteger(numericQuantity) ||
      numericQuantity < 1
    ) {
      return res.status(400).json({
        success: false,
        message: "Quantity must be a positive whole number.",
      });
    }

    const product = await Product.findById(productId);

    if (!product || product.status !== "Active") {
      return res.status(404).json({
        success: false,
        message: "Product is not available.",
      });
    }

    if (product.stock < 1) {
      return res.status(400).json({
        success: false,
        message: "This product is out of stock.",
      });
    }

    if (numericQuantity > product.stock) {
      return res.status(400).json({
        success: false,
        message: `Only ${product.stock} item(s) are available.`,
      });
    }

    let cart = await Cart.findOne({
      user: req.user._id,
    });

    if (!cart) {
      cart = new Cart({
        user: req.user._id,
        items: [],
      });
    }

    const existingItem = cart.items.find(
      (item) =>
        item.product.toString() === product._id.toString()
    );

    let createdNewItem = false;

    if (existingItem) {
      const updatedQuantity =
        existingItem.quantity + numericQuantity;

      if (updatedQuantity > product.stock) {
        return res.status(400).json({
          success: false,
          message: `You can add a maximum of ${product.stock} item(s).`,
        });
      }

      existingItem.quantity = updatedQuantity;
    } else {
      cart.items.push({
        product: product._id,
        quantity: numericQuantity,
      });

      createdNewItem = true;
    }

    await cart.save();

    return sendCartResponse(
      res,
      req.user._id,
      createdNewItem ? 201 : 200,
      createdNewItem
        ? "Product added to cart."
        : "Cart quantity updated."
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Update cart item quantity.
 */
export const updateCartItem = async (
  req,
  res,
  next
) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid cart item id.",
      });
    }

    const quantity = Number(req.body.quantity);

    if (!Number.isInteger(quantity) || quantity < 1) {
      return res.status(400).json({
        success: false,
        message: "Quantity must be a positive whole number.",
      });
    }

    const cart = await Cart.findOne({
      user: req.user._id,
    });

    const item = cart?.items.id(req.params.id);

    if (!item) {
      return res.status(404).json({
        success: false,
        message: "Cart item not found.",
      });
    }

    const product = await Product.findById(item.product);

    if (!product || product.status !== "Active") {
      return res.status(400).json({
        success: false,
        message:
          "This product is no longer available. Remove it from your cart.",
      });
    }

    if (quantity > product.stock) {
      return res.status(400).json({
        success: false,
        message: `Only ${product.stock} item(s) are available.`,
      });
    }

    item.quantity = quantity;

    await cart.save();

    return sendCartResponse(
      res,
      req.user._id,
      200,
      "Cart item updated."
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Remove one item from cart.
 */
export const removeCartItem = async (
  req,
  res,
  next
) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid cart item id.",
      });
    }

    const cart = await Cart.findOne({
      user: req.user._id,
    });

    const item = cart?.items.id(req.params.id);

    if (!item) {
      return res.status(404).json({
        success: false,
        message: "Cart item not found.",
      });
    }

    cart.items.pull(item._id);

    await cart.save();

    return sendCartResponse(
      res,
      req.user._id,
      200,
      "Product removed from cart."
    );
  } catch (error) {
    next(error);
  }
};

/**
 * Clear the entire cart.
 */
export const clearCart = async (req, res, next) => {
  try {
    await Cart.findOneAndUpdate(
      {
        user: req.user._id,
      },
      {
        $set: {
          items: [],
        },
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    );

    return res.json({
      success: true,
      message: "Cart cleared successfully.",
      cart: {
        user: req.user._id,
        items: [],
        totalItems: 0,
        subtotal: 0,
      },
    });
  } catch (error) {
    next(error);
  }
};