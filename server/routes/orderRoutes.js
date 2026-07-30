import express from "express";

import {
  protect,
  authorize,
} from "../middleware/authMiddleware.js";

import {
  createOrder,
  myOrders,
  getMyOrder,
  cancelMyOrder,
  sellerOrders,
  updateSellerOrderItem,
  adminOrders,
  updateAdminOrder,
} from "../controllers/orderController.js";

const router = express.Router();

/*
|--------------------------------------------------------------------------
| Buyer order routes
|--------------------------------------------------------------------------
*/

router.post(
  "/",
  protect,
  createOrder
);

router.get(
  "/my-orders",
  protect,
  myOrders
);

/*
|--------------------------------------------------------------------------
| Seller order routes
|--------------------------------------------------------------------------
*/

router.get(
  "/seller/orders",
  protect,
  authorize("seller", "admin"),
  sellerOrders
);

router.patch(
  "/:id/seller-status",
  protect,
  authorize("seller", "admin"),
  updateSellerOrderItem
);

/*
|--------------------------------------------------------------------------
| Admin order routes
|--------------------------------------------------------------------------
*/

router.get(
  "/admin/orders",
  protect,
  authorize("admin"),
  adminOrders
);

router.patch(
  "/:id/admin-status",
  protect,
  authorize("admin"),
  updateAdminOrder
);

/*
|--------------------------------------------------------------------------
| Parameterized buyer routes
|--------------------------------------------------------------------------
*/

router.get(
  "/:id",
  protect,
  getMyOrder
);

router.patch(
  "/:id/cancel",
  protect,
  cancelMyOrder
);

export default router;
