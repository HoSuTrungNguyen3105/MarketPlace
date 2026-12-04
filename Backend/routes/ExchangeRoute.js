import express from "express";
import { protectRoute } from "../lib/check.js";
import {
  createRequest,
  createReview,
  getMyRequests,
  getUserReviews,
  updateRequestStatus,
} from "../Controllers/ExchangeController.js";

const router = express.Router();

// Reviews của 1 user là công khai (hiển thị ở profile)
router.get("/reviews/user/:userId", getUserReviews);

// Còn lại đều yêu cầu đăng nhập
router.use(protectRoute);
router.post("/requests", createRequest);
router.get("/requests", getMyRequests);
router.patch("/requests/:id/status", updateRequestStatus);
router.post("/reviews", createReview);

export default router;
