import mongoose from "mongoose";

// Yêu cầu giao dịch ReUseHub — gộp cả 2 loại trong 1 model để ít phá vỡ nhất:
// - type=GIVE: yêu cầu nhận đồ tặng (offeredPostId luôn trống)
// - type=SWAP: đề nghị trao đổi (offeredPostId = món đồ của người gửi mang ra đổi)
// Bài đăng SELL không đi qua model này (dùng luồng transaction/order hiện có).
const exchangeRequestSchema = mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["GIVE", "SWAP"],
      required: true,
    },
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    receiverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    postId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MarketplacePost",
      required: true,
    },
    offeredPostId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MarketplacePost",
      default: null,
    },
    message: {
      type: String,
      default: "",
      trim: true,
    },
    status: {
      type: String,
      enum: ["PENDING", "ACCEPTED", "REJECTED", "CANCELLED", "COMPLETED"],
      default: "PENDING",
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Chống trùng ở tầng DB: 1 sender chỉ có tối đa 1 yêu cầu PENDING cho 1 bài đăng.
// (Controller cũng kiểm tra trước để trả message thân thiện.)
exchangeRequestSchema.index(
  { senderId: 1, postId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: "PENDING" },
  }
);
exchangeRequestSchema.index({ receiverId: 1, status: 1, createdAt: -1 });
exchangeRequestSchema.index({ senderId: 1, status: 1, createdAt: -1 });

const ExchangeRequestModel = mongoose.model(
  "ExchangeRequest",
  exchangeRequestSchema
);

export default ExchangeRequestModel;
