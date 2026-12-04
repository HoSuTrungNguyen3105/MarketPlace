import mongoose from "mongoose";

const messageSchema = mongoose.Schema(
  {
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
    text: {
      type: String,
    },
    image: {
      type: String,
    },
    // Phase 5: gộp hội thoại 1-1 bằng conversationId xác định từ cặp user
    // (2 id sắp xếp rồi nối "_") để truy vấn/đếm chưa đọc không cần đổi cấu trúc cũ.
    conversationId: {
      type: String,
      index: true,
    },
    isRead: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// conversationId xác định: cùng 1 cặp user luôn cho cùng 1 id dù ai gửi trước
export const buildConversationId = (userA, userB) =>
  [userA.toString(), userB.toString()].sort().join("_");

var MessageModel = mongoose.model("Message", messageSchema);

export default MessageModel;
