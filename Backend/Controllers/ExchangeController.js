import mongoose from "mongoose";
import ExchangeRequestModel from "../models/exchangeRequestModel.js";
import ReviewModel from "../models/reviewModel.js";
import PostModel from "../models/postModel.js";
import NotificationModel from "../models/notificationModel.js";

const AVAILABLE_STATUSES = ["AVAILABLE", "active"];
const isAvailable = (post) =>
  post && AVAILABLE_STATUSES.includes(post.status) && post.isAvailable !== false;

const notify = async (userId, message, type, relatedId) => {
  try {
    await NotificationModel.create({ userId, message, type, relatedId });
  } catch (error) {
    // Thông báo lỗi không được làm hỏng luồng giao dịch chính
    console.error("Failed to create notification:", error.message);
  }
};

const setPostStatus = async (postId, status) => {
  if (!postId) return;
  await PostModel.findByIdAndUpdate(postId, {
    status,
    isAvailable: status === "AVAILABLE",
  });
};

// POST /api/exchange/requests — tạo yêu cầu GIVE hoặc SWAP
export const createRequest = async (req, res) => {
  try {
    const senderId = req.user._id;
    const { postId, offeredPostId, message } = req.body;

    if (!postId || !mongoose.Types.ObjectId.isValid(postId)) {
      return res.status(400).json({ message: "postId không hợp lệ." });
    }

    const post = await PostModel.findById(postId);
    if (!post) {
      return res.status(404).json({ message: "Bài đăng không tồn tại." });
    }
    if (post.userId.toString() === senderId.toString()) {
      return res
        .status(400)
        .json({ message: "Bạn không thể gửi yêu cầu cho bài đăng của chính mình." });
    }
    if (!isAvailable(post)) {
      return res
        .status(400)
        .json({ message: "Bài đăng không còn khả dụng để giao dịch." });
    }
    if (post.listingType === "SELL") {
      return res.status(400).json({
        message:
          "Bài đăng bán (SELL) dùng luồng giao dịch mua bán, không tạo yêu cầu GIVE/SWAP.",
      });
    }

    const type = post.listingType === "GIVE" ? "GIVE" : "SWAP";
    let offeredPost = null;
    if (type === "SWAP") {
      if (!offeredPostId || !mongoose.Types.ObjectId.isValid(offeredPostId)) {
        return res.status(400).json({
          message: "Vui lòng chọn món đồ của bạn để đề nghị trao đổi.",
          field: "offeredPostId",
        });
      }
      offeredPost = await PostModel.findById(offeredPostId);
      if (!offeredPost) {
        return res.status(404).json({ message: "Món đồ đề nghị đổi không tồn tại." });
      }
      if (offeredPost.userId.toString() !== senderId.toString()) {
        return res
          .status(403)
          .json({ message: "Bạn chỉ có thể đề nghị đổi bằng món đồ của chính mình." });
      }
      if (!isAvailable(offeredPost)) {
        return res
          .status(400)
          .json({ message: "Món đồ đề nghị đổi không còn khả dụng." });
      }
    }

    // Chống gửi trùng: cùng sender + cùng bài đăng + đang PENDING
    const duplicate = await ExchangeRequestModel.findOne({
      senderId,
      postId,
      status: "PENDING",
    });
    if (duplicate) {
      return res.status(400).json({
        message: "Bạn đã có một yêu cầu đang chờ cho bài đăng này.",
      });
    }

    const request = await ExchangeRequestModel.create({
      type,
      senderId,
      receiverId: post.userId,
      postId,
      offeredPostId: type === "SWAP" ? offeredPostId : null,
      message: message || "",
    });

    await notify(
      post.userId,
      type === "GIVE"
        ? `Bạn có yêu cầu nhận đồ tặng mới cho bài "${post.title}".`
        : `Bạn có đề nghị trao đổi mới cho bài "${post.title}".`,
      type === "GIVE" ? "give" : "exchange",
      request._id
    );

    res.status(201).json({ message: "Đã gửi yêu cầu.", request });
  } catch (error) {
    if (error.code === 11000) {
      return res
        .status(400)
        .json({ message: "Bạn đã có một yêu cầu đang chờ cho bài đăng này." });
    }
    console.error("Error in createRequest:", error);
    res.status(500).json({ message: "Lỗi hệ thống." });
  }
};

// GET /api/exchange/requests?box=inbox|outbox|all — yêu cầu liên quan tới user hiện tại
export const getMyRequests = async (req, res) => {
  try {
    const userId = req.user._id;
    const box = req.query.box || "all";
    const filter = {};
    if (box === "inbox") filter.receiverId = userId;
    else if (box === "outbox") filter.senderId = userId;
    else filter.$or = [{ senderId: userId }, { receiverId: userId }];
    if (req.query.status) filter.status = req.query.status;

    const requests = await ExchangeRequestModel.find(filter)
      .populate("postId", "title images listingType price status")
      .populate("offeredPostId", "title images listingType price status")
      .populate("senderId", "username")
      .populate("receiverId", "username")
      .sort({ createdAt: -1 })
      .lean();

    // Đánh dấu yêu cầu nào user đã đánh giá rồi (để frontend ẩn form review)
    const ids = requests.map((r) => r._id);
    const myReviews = await ReviewModel.find({
      requestId: { $in: ids },
      reviewerId: userId,
    }).select("requestId");
    const reviewedSet = new Set(myReviews.map((r) => r.requestId.toString()));
    for (const r of requests) {
      r.myReviewed = reviewedSet.has(r._id.toString());
    }

    res.status(200).json({ requests });
  } catch (error) {
    console.error("Error in getMyRequests:", error);
    res.status(500).json({ message: "Lỗi hệ thống." });
  }
};

// PATCH /api/exchange/requests/:id/status — {status} hoặc {action}
// Quyền theo vai trò: receiver duyệt/từ chối; sender huỷ; cả hai xác nhận hoàn tất.
export const updateRequestStatus = async (req, res) => {
  try {
    const userId = req.user._id.toString();
    const { id } = req.params;
    const next = (req.body.status || req.body.action || "").toUpperCase();

    if (!["ACCEPTED", "REJECTED", "CANCELLED", "COMPLETED"].includes(next)) {
      return res.status(400).json({ message: "Trạng thái đích không hợp lệ." });
    }

    const request = await ExchangeRequestModel.findById(id);
    if (!request) {
      return res.status(404).json({ message: "Không tìm thấy yêu cầu." });
    }
    const isSender = request.senderId.toString() === userId;
    const isReceiver = request.receiverId.toString() === userId;
    if (!isSender && !isReceiver) {
      return res.status(403).json({ message: "Bạn không thuộc giao dịch này." });
    }

    const current = request.status;
    const invalid = () =>
      res.status(400).json({
        message: `Không thể chuyển từ ${current} sang ${next}.`,
      });

    if (next === "ACCEPTED") {
      if (!isReceiver || current !== "PENDING") return invalid();
      // Kiểm tra lại tính khả dụng trước khi giữ chỗ
      const post = await PostModel.findById(request.postId);
      if (!isAvailable(post)) {
        return res
          .status(400)
          .json({ message: "Bài đăng không còn khả dụng." });
      }
      request.status = "ACCEPTED";
      await request.save();
      await setPostStatus(request.postId, "RESERVED");
      if (request.offeredPostId) {
        await setPostStatus(request.offeredPostId, "RESERVED");
      }
      await notify(
        request.senderId,
        "Yêu cầu của bạn đã được chấp nhận. Hãy thống nhất giao nhận với đối tác.",
        request.type === "GIVE" ? "give" : "exchange",
        request._id
      );
    } else if (next === "REJECTED") {
      if (!isReceiver || current !== "PENDING") return invalid();
      request.status = "REJECTED";
      await request.save();
      await notify(
        request.senderId,
        "Yêu cầu của bạn đã bị từ chối.",
        request.type === "GIVE" ? "give" : "exchange",
        request._id
      );
    } else if (next === "CANCELLED") {
      if (!isSender || !["PENDING", "ACCEPTED"].includes(current)) {
        return invalid();
      }
      request.status = "CANCELLED";
      await request.save();
      if (current === "ACCEPTED") {
        await setPostStatus(request.postId, "AVAILABLE");
        if (request.offeredPostId) {
          await setPostStatus(request.offeredPostId, "AVAILABLE");
        }
      }
      await notify(
        request.receiverId,
        "Đối tác đã huỷ yêu cầu giao dịch.",
        request.type === "GIVE" ? "give" : "exchange",
        request._id
      );
    } else if (next === "COMPLETED") {
      if (current !== "ACCEPTED") return invalid();
      request.status = "COMPLETED";
      request.completedAt = new Date();
      await request.save();
      await setPostStatus(request.postId, "COMPLETED");
      if (request.offeredPostId) {
        await setPostStatus(request.offeredPostId, "COMPLETED");
      }
      const otherParty = isSender ? request.receiverId : request.senderId;
      await notify(
        otherParty,
        "Giao dịch đã được xác nhận hoàn tất. Bạn có thể đánh giá đối tác.",
        request.type === "GIVE" ? "give" : "exchange",
        request._id
      );
    }

    res.status(200).json({ message: "Đã cập nhật trạng thái.", request });
  } catch (error) {
    console.error("Error in updateRequestStatus:", error);
    res.status(500).json({ message: "Lỗi hệ thống." });
  }
};

// POST /api/exchange/reviews — đánh giá đối tác sau khi COMPLETED
export const createReview = async (req, res) => {
  try {
    const reviewerId = req.user._id;
    const { requestId, rating, comment } = req.body;

    if (!requestId || !mongoose.Types.ObjectId.isValid(requestId)) {
      return res.status(400).json({ message: "requestId không hợp lệ." });
    }
    const numericRating = Number(rating);
    if (!numericRating || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({ message: "Rating phải từ 1 đến 5." });
    }

    const request = await ExchangeRequestModel.findById(requestId);
    if (!request) {
      return res.status(404).json({ message: "Không tìm thấy yêu cầu." });
    }
    if (request.status !== "COMPLETED") {
      return res
        .status(400)
        .json({ message: "Chỉ đánh giá được sau khi giao dịch hoàn tất." });
    }
    const isSender = request.senderId.toString() === reviewerId.toString();
    const isReceiver = request.receiverId.toString() === reviewerId.toString();
    if (!isSender && !isReceiver) {
      return res.status(403).json({ message: "Bạn không thuộc giao dịch này." });
    }
    const reviewedUserId = isSender ? request.receiverId : request.senderId;

    // Chống đánh giá trùng (unique index ở model là lớp bảo vệ thứ hai)
    const existingReview = await ReviewModel.findOne({
      requestId,
      reviewerId,
    });
    if (existingReview) {
      return res
        .status(400)
        .json({ message: "Bạn đã đánh giá giao dịch này rồi." });
    }

    const review = await ReviewModel.create({
      reviewerId,
      reviewedUserId,
      requestId,
      rating: numericRating,
      comment: comment || "",
    });

    await notify(
      reviewedUserId,
      `Bạn nhận được đánh giá ${numericRating}/5 từ một giao dịch đã hoàn tất.`,
      "info",
      review._id
    );

    res.status(201).json({ message: "Đã gửi đánh giá.", review });
  } catch (error) {
    if (error.code === 11000) {
      return res
        .status(400)
        .json({ message: "Bạn đã đánh giá giao dịch này rồi." });
    }
    console.error("Error in createReview:", error);
    res.status(500).json({ message: "Lỗi hệ thống." });
  }
};

// GET /api/exchange/reviews/user/:userId — danh sách + điểm trung bình (reputation)
export const getUserReviews = async (req, res) => {
  try {
    const { userId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ message: "userId không hợp lệ." });
    }
    const reviews = await ReviewModel.find({ reviewedUserId: userId })
      .populate("reviewerId", "username")
      .sort({ createdAt: -1 })
      .lean();
    const average =
      reviews.length > 0
        ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
        : 0;
    res.status(200).json({
      reviews,
      summary: {
        totalReviews: reviews.length,
        averageRating: Math.round(average * 10) / 10,
      },
    });
  } catch (error) {
    console.error("Error in getUserReviews:", error);
    res.status(500).json({ message: "Lỗi hệ thống." });
  }
};
