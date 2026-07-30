import express from "express";
import {
  uploadSingleImage,
  uploadMultipleImages,
} from "../controllers/uploadController.js";
import {
  protect,
  authorize,
  requireApprovedSellerStore,
} from "../middleware/authMiddleware.js";
import upload from "../middleware/uploadMiddleware.js";

const router = express.Router();

// Upload one product image
router.post(
  "/single",
  protect,
  authorize("seller", "admin"),
  requireApprovedSellerStore,
  upload.single("image"),
  uploadSingleImage
);

// Upload maximum 5 product images
router.post(
  "/multiple",
  protect,
  authorize("seller", "admin"),
  requireApprovedSellerStore,
  upload.array("images", 5),
  uploadMultipleImages
);

export default router;
