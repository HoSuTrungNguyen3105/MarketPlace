import { protectRoute } from "./check.js";

// Middleware yêu cầu quyền admin. Dùng sau protectRoute (req.user đã có).
// Tách riêng để AdminRoute và StatsRoute dùng chung.
export const requireAdmin = (req, res, next) => {
  if (!req.user) {
    return res
      .status(401)
      .json({ message: "Unauthorized - No Token Provided" });
  }
  if (req.user.role !== "admin") {
    return res
      .status(403)
      .json({ message: "Forbidden - Admin access required" });
  }
  next();
};

export const adminOnly = [protectRoute, requireAdmin];
