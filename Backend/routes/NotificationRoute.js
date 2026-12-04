import express from "express";
import { protectRoute } from "../lib/check.js";
import NotificationModel from "../models/notificationModel.js";

const router = express.Router();

router.use(protectRoute);

// GET /api/notifications — thông báo của user hiện tại (mới nhất trước, có phân trang)
router.get("/", async (req, res) => {
  try {
    const pageNum = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const [notifications, total, unread] = await Promise.all([
      NotificationModel.find({ userId: req.user._id })
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum),
      NotificationModel.countDocuments({ userId: req.user._id }),
      NotificationModel.countDocuments({ userId: req.user._id, isRead: false }),
    ]);
    res.json({
      status: "Success",
      data: notifications,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
      unread,
    });
  } catch (error) {
    console.error("Error fetching notifications:", error);
    res.status(500).json({ message: "Error retrieving notifications" });
  }
});

// PATCH /api/notifications/:id/read — đánh dấu đã đọc
router.patch("/:id/read", async (req, res) => {
  try {
    const notification = await NotificationModel.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { isRead: true },
      { new: true }
    );
    if (!notification) {
      return res.status(404).json({ message: "Notification not found" });
    }
    res.json({ status: "Success", data: notification });
  } catch (error) {
    res.status(500).json({ message: "Error updating notification" });
  }
});

// PATCH /api/notifications/read-all — đánh dấu tất cả đã đọc
router.patch("/read-all", async (req, res) => {
  try {
    await NotificationModel.updateMany(
      { userId: req.user._id, isRead: false },
      { isRead: true }
    );
    res.json({ status: "Success", message: "All notifications marked as read" });
  } catch (error) {
    res.status(500).json({ message: "Error updating notifications" });
  }
});

export default router;
