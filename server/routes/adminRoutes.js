import express from "express";
import {
  getAdminDashboard,
  getAllUsers,
  updateUserRole,
  deleteUser,
  getAllStores,
  updateStoreStatus,
  getAllProducts,
  deleteProductByAdmin,
  getAllOrders,
  updateOrderStatusByAdmin,
  updateProductByAdmin,
} from "../controllers/adminController.js";
import {
  getAdminAnalytics,
  getAdminReports,
} from "../controllers/analyticsController.js";
import {
  protect,
  adminOnly,
} from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect, adminOnly);

router.get("/dashboard", getAdminDashboard);
router.get("/analytics", getAdminAnalytics);
router.get("/reports", getAdminReports);

router.get("/users", getAllUsers);
router.put("/users/:id/role", updateUserRole);
router.delete("/users/:id", deleteUser);

router.get("/stores", getAllStores);
router.get("/sellers", getAllStores);
router.put("/stores/:id/status", updateStoreStatus);
router.put("/sellers/:id/status", updateStoreStatus);

router.get("/products", getAllProducts);
router.patch("/products/:id", updateProductByAdmin);
router.delete("/products/:id", deleteProductByAdmin);

router.get("/orders", getAllOrders);
router.put("/orders/:id/status", updateOrderStatusByAdmin);

export default router;
