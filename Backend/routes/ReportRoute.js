import express from "express";
import { protectRoute } from "../lib/check.js";
import { adminOnly } from "../lib/admin.js";
import {
  createReport,
  getReports,
  updateReportStatus,
} from "../Controllers/ReportController.js";

const router = express.Router();

router.post("/", protectRoute, createReport);
router.get("/", ...adminOnly, getReports);
router.patch("/:id/status", ...adminOnly, updateReportStatus);

export default router;
