import express from "express";
import { protectRoute } from "../lib/check.js";
import {
  checkTransactionStatus,
  createTransaction,
  getTransactionById,
  getTransactions,
  updateTransactionStatus,
} from "../Controllers/TransactionController.js";

const router = express.Router();

// Mọi route giao dịch đều yêu cầu đăng nhập
router.use(protectRoute);

router.post("/", createTransaction);
router.get("/", getTransactions);
// "/check" phải khai báo TRƯỚC "/:id" — trước đây bị GET /:id nuốt mất
router.get("/check", checkTransactionStatus);
router.get("/:id", getTransactionById);
router.put("/:id", updateTransactionStatus);
export default router;
