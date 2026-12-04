import mongoose from "mongoose";

const NotificationSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  message: { type: String, required: true },
  // ReUseHub: phân loại thông báo để frontend hiển thị/lọc theo loại
  type: {
    type: String,
    enum: ["info", "transaction", "exchange", "give", "message", "report", "system"],
    default: "info",
  },
  relatedId: { type: mongoose.Schema.Types.ObjectId, default: null },
  isRead: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});

export default mongoose.model("Notification", NotificationSchema);
