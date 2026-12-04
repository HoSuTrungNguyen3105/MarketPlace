import express from "express";
import {
  getAdminStats,
  getSustainabilityStats,
  getUserStats,
} from "../Controllers/StatsController.js";
import { protectRoute } from "../lib/check.js";
import { adminOnly } from "../lib/admin.js";

const router = express.Router();

router.get("/admin", ...adminOnly, getAdminStats);
router.get("/me", protectRoute, getUserStats);
router.get("/sustainability", protectRoute, getSustainabilityStats);

export default router;
