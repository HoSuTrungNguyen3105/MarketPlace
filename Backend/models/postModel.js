import mongoose from "mongoose";

const postSchema = mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
    },
    category: {
      type: Number,
      required: true,
    },
    // ReUseHub: hình thức đăng tin. Bài cũ mặc định SELL (trước đây mọi bài đều là rao bán).
    listingType: {
      type: String,
      enum: ["GIVE", "SWAP", "SELL"],
      default: "SELL",
    },
    price: {
      type: Number,
      // Chỉ bắt buộc > 0 đối với SELL (kiểm tra ở controller). GIVE luôn 0, SWAP có thể 0.
      required: false,
      default: 0,
      min: 0,
    },
    location: {
      type: String,
    },
    geoLocation: {
      latitude: { type: Number },
      longitude: { type: Number },
    },
    images: {
      type: [String],
      default: [],
    },
    contact: {
      type: String,
    },
    condition: {
      type: String,
      // Chuẩn ReUseHub: NEW / LIKE_NEW / GOOD / FAIR / NEEDS_REPAIR.
      // Giữ thêm "new" / "used" (giá trị legacy) để bài cũ không bị lỗi validation khi save lại.
      enum: ["NEW", "LIKE_NEW", "GOOD", "FAIR", "NEEDS_REPAIR", "new", "used"],
      default: "GOOD",
    },
    sellerRating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
    views: {
      type: Number,
      default: 0,
    },
    reports: {
      type: [
        {
          reportedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
          reportedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    keywords: {
      type: [String],
      default: [],
    },
    favoritesCount: {
      type: Number,
      default: 0,
    },
    isPromoted: {
      type: Boolean,
      default: false,
    },
    moderationStatus: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },
    // Kết quả quét hỗ trợ kiểm duyệt (Phase 6) — chỉ là cờ tham khảo,
    // admin vẫn quyết định qua moderationStatus/status như cũ.
    aiModeration: {
      flagged: { type: Boolean, default: false },
      risk: { type: String, enum: ["low", "medium", "high"], default: "low" },
      reasons: { type: [String], default: [] },
      checkedAt: { type: Date, default: null },
    },
    status: {
      type: String,
      // Chuẩn ReUseHub: AVAILABLE / RESERVED / COMPLETED / HIDDEN / REJECTED.
      // Ánh xạ legacy: active -> AVAILABLE, archived -> COMPLETED, deleted -> HIDDEN.
      // Vẫn chấp nhận giá trị legacy trong enum để dữ liệu cũ không gãy validation;
      // code mới chỉ ghi giá trị chuẩn. moderationStatus (pending/approved/rejected)
      // giữ riêng cho luồng kiểm duyệt của admin.
      enum: [
        "AVAILABLE",
        "RESERVED",
        "COMPLETED",
        "HIDDEN",
        "REJECTED",
        "active",
        "archived",
        "deleted",
      ],
      default: "AVAILABLE",
    },
    // Bổ sung các fields động theo từng danh mục
    customFields: {
      type: Map,
      of: mongoose.Schema.Types.Mixed,
      default: {}, // Dữ liệu động cho từng danh mục
    },
  },
  {
    timestamps: true,
  }
);

// Indexes phục vụ tìm kiếm/lọc phổ biến ở trang Explore
postSchema.index({ title: "text", description: "text", keywords: "text" });
postSchema.index({ category: 1, createdAt: -1 });
postSchema.index({ listingType: 1, createdAt: -1 });
postSchema.index({ status: 1, createdAt: -1 });
postSchema.index({ location: 1 });
postSchema.index({ userId: 1, createdAt: -1 });

const PostModel = mongoose.model("MarketplacePost", postSchema);

export default PostModel;
