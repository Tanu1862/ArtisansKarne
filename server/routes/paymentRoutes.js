import express from "express";

import {
  protect,
} from "../middleware/authMiddleware.js";

import {
  confirmPayment,
} from "../controllers/paymentController.js";

const router = express.Router();

/*
|--------------------------------------------------------------------------
| Buyer payment routes
|--------------------------------------------------------------------------
*/

router.post(
  "/orders/:orderId/confirm",
  protect,
  confirmPayment
);

export default router;