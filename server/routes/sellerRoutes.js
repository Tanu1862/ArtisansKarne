import express from "express";
import {
  getSellerDashboard,
  getSellerProducts,
  createSellerProduct,
  updateSellerProduct,
  deleteSellerProduct,
  getSellerOrders,
  updateSellerOrderStatus,
} from "../controllers/sellerController.js";
import {
  getSellerAnalytics,
  getSellerRevenue,
} from "../controllers/analyticsController.js";
import {
  protect,
  sellerOnly,
  requireApprovedSellerStore,
} from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect, sellerOnly, requireApprovedSellerStore);

router.get("/dashboard", getSellerDashboard);
router.get("/revenue", getSellerRevenue);
router.get("/analytics", getSellerAnalytics);

router.get("/products", getSellerProducts);
router.post("/products", createSellerProduct);
router.put("/products/:id", updateSellerProduct);
router.delete("/products/:id", deleteSellerProduct);

router.get("/orders", getSellerOrders);
router.put("/orders/:id/status", updateSellerOrderStatus);

export default router;
