import mongoose from "mongoose";

// Báo cáo vi phạm (Phase 5): user báo cáo bài đăng hoặc người dùng.
// Luồng cũ (mảng reports trong Post) vẫn giữ; report mới đồng thời được
// ghi vào mảng đó để thống kê "bài bị báo cáo" ở Admin Dashboard khớp nhau.
const reportSchema = mongoose.Schema(
  {
    reporterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    postId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MarketplacePost",
      default: null,
    },
    reportedUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    reason: {
      type: String,
      required: true,
      trim: true,
    },
    details: {
      type: String,
      default: "",
      trim: true,
    },
    status: {
      type: String,
      enum: ["pending", "reviewed", "dismissed"],
      default: "pending",
    },
  },
  { timestamps: true }
);

reportSchema.index({ status: 1, createdAt: -1 });
reportSchema.index({ postId: 1 });

const ReportModel = mongoose.model("Report", reportSchema);

export default ReportModel;
