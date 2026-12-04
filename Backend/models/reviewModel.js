import mongoose from "mongoose";

// Đánh giá sau khi một ExchangeRequest COMPLETED.
// Mỗi bên chỉ đánh giá đối phương 1 lần cho mỗi yêu cầu (unique index).
const reviewSchema = mongoose.Schema(
  {
    reviewerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    reviewedUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    requestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ExchangeRequest",
      required: true,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    comment: {
      type: String,
      default: "",
      trim: true,
    },
  },
  { timestamps: true }
);

reviewSchema.index({ requestId: 1, reviewerId: 1 }, { unique: true });
reviewSchema.index({ reviewedUserId: 1, createdAt: -1 });

const ReviewModel = mongoose.model("Review", reviewSchema);

export default ReviewModel;
