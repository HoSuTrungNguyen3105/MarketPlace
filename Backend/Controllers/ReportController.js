import mongoose from "mongoose";
import ReportModel from "../models/reportModel.js";
import PostModel from "../models/postModel.js";

// POST /api/reports — tạo báo cáo (bài đăng hoặc người dùng)
export const createReport = async (req, res) => {
  try {
    const reporterId = req.user._id;
    const { postId, reportedUserId, reason, details } = req.body;

    if (!reason || !reason.trim()) {
      return res.status(400).json({ message: "Vui lòng nhập lý do báo cáo." });
    }
    if (!postId && !reportedUserId) {
      return res
        .status(400)
        .json({ message: "Cần chỉ rõ bài đăng hoặc người dùng bị báo cáo." });
    }

    let post = null;
    if (postId) {
      if (!mongoose.Types.ObjectId.isValid(postId)) {
        return res.status(400).json({ message: "postId không hợp lệ." });
      }
      post = await PostModel.findById(postId);
      if (!post) {
        return res.status(404).json({ message: "Bài đăng không tồn tại." });
      }
      // Chống báo cáo trùng bởi cùng 1 user (khớp hành vi của luồng report cũ)
      const already = (post.reports || []).some(
        (r) => r.reportedBy?.toString() === reporterId.toString()
      );
      if (already) {
        return res
          .status(400)
          .json({ message: "Bạn đã báo cáo bài viết này." });
      }
    }

    const report = await ReportModel.create({
      reporterId,
      postId: postId || null,
      reportedUserId: reportedUserId || null,
      reason: reason.trim(),
      details: details || "",
    });

    // Đồng bộ vào mảng reports của Post để thống kê admin cũ vẫn đúng
    if (post) {
      post.reports.push({ reportedBy: reporterId });
      await post.save();
    }

    res.status(201).json({ message: "Đã gửi báo cáo.", report });
  } catch (error) {
    console.error("Error in createReport:", error);
    res.status(500).json({ message: "Lỗi hệ thống." });
  }
};

// GET /api/reports?status= — admin xem danh sách báo cáo
export const getReports = async (req, res) => {
  try {
    const filter = {};
    if (["pending", "reviewed", "dismissed"].includes(req.query.status)) {
      filter.status = req.query.status;
    }
    const pageNum = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const [reports, total] = await Promise.all([
      ReportModel.find(filter)
        .populate("reporterId", "username")
        .populate("postId", "title")
        .populate("reportedUserId", "username")
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum),
      ReportModel.countDocuments(filter),
    ]);
    res.json({
      status: "Success",
      data: reports,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    console.error("Error in getReports:", error);
    res.status(500).json({ message: "Lỗi hệ thống." });
  }
};

// PATCH /api/reports/:id/status — admin xử lý báo cáo (quyết định cuối cùng ở admin)
export const updateReportStatus = async (req, res) => {
  try {
    const { status } = req.body;
    if (!["pending", "reviewed", "dismissed"].includes(status)) {
      return res.status(400).json({ message: "Trạng thái không hợp lệ." });
    }
    const report = await ReportModel.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );
    if (!report) {
      return res.status(404).json({ message: "Báo cáo không tồn tại." });
    }
    res.json({ status: "Success", data: report });
  } catch (error) {
    console.error("Error in updateReportStatus:", error);
    res.status(500).json({ message: "Lỗi hệ thống." });
  }
};
