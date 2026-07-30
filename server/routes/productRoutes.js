import express from "express";

import {
  getProducts,
  getProductById,
  addProduct,
  updateProduct,
  deleteProduct,
  getSellerProducts,
} from "../controllers/productController.js";

import {
  protect,
  authorize,
  requireApprovedSellerStore,
} from "../middleware/authMiddleware.js";

const router = express.Router();

/* ---------- Public Routes ---------- */

// Get all products
router.get("/", getProducts);

/* ---------- Seller/Admin Routes ---------- */

// Get logged-in seller products
// Specific route must remain before "/:id"
router.get(
  "/seller/my-products",
  protect,
  authorize("seller", "admin"),
  requireApprovedSellerStore,
  getSellerProducts
);

// Create a product
router.post(
  "/",
  protect,
  authorize("seller", "admin"),
  requireApprovedSellerStore,
  addProduct
);

// Update a product
router.put(
  "/:id",
  protect,
  authorize("seller", "admin"),
  requireApprovedSellerStore,
  updateProduct
);

// Delete a product
router.delete(
  "/:id",
  protect,
  authorize("seller", "admin"),
  requireApprovedSellerStore,
  deleteProduct
);

/* ---------- Dynamic Public Route ---------- */

// Get single product
// Keep this route after "/seller/my-products"
router.get("/:id", getProductById);

export default router;
