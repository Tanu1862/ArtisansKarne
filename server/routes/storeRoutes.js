import express from "express";
import {
  createStore,
  getMyStore,
  updateMyStore,
  getStoreById,
} from "../controllers/storeController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/", protect, createStore);
router.get("/my-store", protect, getMyStore);
router.put("/my-store", protect, updateMyStore);
router.get("/:id", getStoreById);

export default router;