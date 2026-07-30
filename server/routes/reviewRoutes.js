import express from "express";
import {
  getProductReviews,
  getMyReviews,
  createReview,
  updateReview,
  deleteReview,
} from "../controllers/reviewController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.get("/product/:productId", getProductReviews);
router.get("/my", protect, getMyReviews);

router.post("/", protect, createReview);

router.put("/:id", protect, updateReview);

router.delete("/:id", protect, deleteReview);

export default router;
