import express from "express";
import { protectRoute } from "../lib/check.js";
import { adminOnly } from "../lib/admin.js";
import {
  describe,
  flags,
  matches,
  moderate,
  searchParse,
} from "../Controllers/AiController.js";

const router = express.Router();

// Tính năng AI cho user đã đăng nhập
router.post("/describe", protectRoute, describe);
router.post("/search-parse", protectRoute, searchParse);
router.get("/matches/:postId", protectRoute, matches);

// Moderation assist — chỉ admin
router.post("/moderate", ...adminOnly, moderate);
router.get("/flags", ...adminOnly, flags);

export default router;
