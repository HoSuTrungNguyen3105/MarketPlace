import UserModel from "../models/userModel.js";
import cloudinary from "../lib/cloudinary.js"; // Đảm bảo đã cấu hình Cloudinary
import MarkModel from "../models/markModel.js";
import mongoose from "mongoose";
import PostModel from "../models/postModel.js";
export const createPost = async (req, res) => {
  try {
    const {
      title,
      description,
      category,
      price,
      location,
      contact,
      images,
      condition,
      customFields,
    } = req.body;
    const listingType = ["GIVE", "SWAP", "SELL"].includes(req.body.listingType)
      ? req.body.listingType
      : "SELL";
    // Ưu tiên user từ token (protectRoute); fallback userId trong body cho luồng cũ
    const userId = req.user?._id || req.body.userId;

    // Kiểm tra người dùng (Mongoose findById — trước đây dùng findByPk của Sequelize nên gãy)
    const user = await UserModel.findById(userId);
    if (!user) {
      return res
        .status(400)
        .json({ message: "Người dùng không tồn tại", field: "userId" });
    }

    // Kiểm tra các trường bắt buộc
    if (!title?.trim()) {
      return res
        .status(400)
        .json({ message: "Tiêu đề là bắt buộc", field: "title" });
    }

    const numericPrice = Number(price) || 0;
    if (listingType === "SELL" && numericPrice <= 0) {
      return res
        .status(400)
        .json({ message: "Giá phải lớn hơn 0 đối với tin bán (SELL)", field: "price" });
    }
    if (listingType === "GIVE" && numericPrice !== 0) {
      return res
        .status(400)
        .json({ message: "Tin tặng (GIVE) phải có giá 0", field: "price" });
    }

    // Kiểm tra danh mục
    const cate = Number(category);
    const allowedCategories = Array.from({ length: 20 }, (_, i) => i + 1);
    if (isNaN(cate) || !allowedCategories.includes(cate)) {
      return res
        .status(400)
        .json({ message: "Danh mục không hợp lệ", field: "category" });
    }
    if (
      !Array.isArray(images) ||
      images.some((img) => typeof img !== "string")
    ) {
      return res
        .status(400)
        .json({ message: "Dữ liệu ảnh không hợp lệ", field: "images" });
    }

    // Upload ảnh lên Cloudinary
    const imageUrls = await handleImageUpload(images);

    // Thay thế dấu xuống hàng và khoảng trắng bằng các ký tự đặc biệt
    const formattedDescription = (description || "").replace(/\n/g, "{{newline}}");

    // Tạo bài đăng mới (schema images là [String], customFields là Map — lưu đúng kiểu, không stringify)
    const newPost = await PostModel.create({
      title,
      description: formattedDescription, // Lưu description đã giữ nguyên khoảng trắng và xuống dòng
      category: cate,
      listingType,
      price: listingType === "GIVE" ? 0 : numericPrice,
      location,
      contact,
      images: imageUrls,
      condition: condition || "GOOD",
      customFields: customFields || {},
      userId,
    });

    return res.status(201).json({
      message: "Bài đăng đã được tạo thành công",
      post: newPost,
    });
  } catch (error) {
    console.error("Lỗi khi tạo bài đăng:", error);
    return res.status(500).json({
      message: "Có lỗi xảy ra khi tạo bài đăng",
      error: error.message,
    });
  }
};
const handleImageUpload = async (images) => {
  const imageUrls = [];

  for (let i = 0; i < images.length; i++) {
    try {
      const uploadResponse = await cloudinary.uploader.upload(images[i], {
        resource_type: "auto", // Tự động nhận dạng loại tệp
      });
      imageUrls.push(uploadResponse.secure_url); // Lưu URL của ảnh vào mảng
    } catch (error) {
      console.error("Lỗi khi upload ảnh:", error);
      throw new Error("Có lỗi xảy ra khi upload ảnh");
    }
  }

  return imageUrls;
};

export const getAllPosts = async (req, res) => {
  try {
    const {
      q,
      category,
      listingType,
      condition,
      location,
      sort = "newest",
      page = 1,
      limit = 20,
      moderationStatus,
    } = req.query;

    const filter = {};
    if (category !== undefined && category !== "") {
      const cate = Number(category);
      if (!Number.isNaN(cate)) filter.category = cate;
    }
    if (["GIVE", "SWAP", "SELL"].includes(listingType)) {
      filter.listingType = listingType;
    }
    if (condition) filter.condition = condition;
    if (["pending", "approved", "rejected"].includes(moderationStatus)) {
      filter.moderationStatus = moderationStatus;
    }
    if (location) filter.location = { $regex: location, $options: "i" };
    if (q) {
      // Ưu tiên text index; fallback regex nếu text search không có kết quả do index chưa kịp tạo
      filter.$text = { $search: q };
    }

    const sortOptions = {
      newest: { createdAt: -1 },
      oldest: { createdAt: 1 },
      price_asc: { price: 1 },
      price_desc: { price: -1 },
      most_viewed: { views: -1 },
    };

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));

    let posts;
    let total;
    try {
      [posts, total] = await Promise.all([
        PostModel.find(filter)
          .populate("userId", "username _id") // Trả cả username và _id từ UserModel
          .sort(sortOptions[sort] || sortOptions.newest)
          .skip((pageNum - 1) * limitNum)
          .limit(limitNum),
        PostModel.countDocuments(filter),
      ]);
    } catch (err) {
      if (q && err.code === 27) {
        // Text index chưa tồn tại -> fallback tìm theo regex trên title/description
        const { $text, ...rest } = filter;
        const regexFilter = {
          ...rest,
          $or: [
            { title: { $regex: q, $options: "i" } },
            { description: { $regex: q, $options: "i" } },
          ],
        };
        [posts, total] = await Promise.all([
          PostModel.find(regexFilter)
            .populate("userId", "username _id")
            .sort(sortOptions[sort] || sortOptions.newest)
            .skip((pageNum - 1) * limitNum)
            .limit(limitNum),
          PostModel.countDocuments(regexFilter),
        ]);
      } else {
        throw err;
      }
    }

    return res.json({
      status: "Success",
      data: posts, // Trả về danh sách bài đăng với thông tin báo cáo
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    console.error("Error in getAllPosts:", error);
    res.status(500).json({ message: "Error retrieving posts" });
  }
};

// Lấy danh sách bài đăng của một user (trang profile / My Listings)
export const getPostsByUser = async (req, res) => {
  try {
    const { userId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ message: "Invalid userId" });
    }
    const pageNum = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const [posts, total] = await Promise.all([
      PostModel.find({ userId })
        .sort({ createdAt: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum),
      PostModel.countDocuments({ userId }),
    ]);
    return res.json({
      status: "Success",
      data: posts,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    console.error("Error in getPostsByUser:", error);
    res.status(500).json({ message: "Error retrieving posts" });
  }
};

// Cập nhật bài đăng — chỉ chủ sở hữu mới sửa được
export const updatePost = async (req, res) => {
  try {
    const { id } = req.params;
    const post = await PostModel.findById(id);
    if (!post) {
      return res.status(404).json({ message: "Post not found" });
    }
    const requesterId = req.user?._id || req.body.userId;
    if (!requesterId || post.userId.toString() !== requesterId.toString()) {
      return res.status(403).json({ message: "Bạn không có quyền sửa bài đăng này" });
    }
    const allowed = [
      "title",
      "description",
      "category",
      "price",
      "location",
      "contact",
      "condition",
      "listingType",
      "status",
      "images",
      "customFields",
    ];
    for (const field of allowed) {
      if (req.body[field] !== undefined) post[field] = req.body[field];
    }
    if (post.listingType === "GIVE") post.price = 0;
    if (post.listingType === "SELL" && (!post.price || post.price <= 0)) {
      return res
        .status(400)
        .json({ message: "Giá phải lớn hơn 0 đối với tin bán (SELL)", field: "price" });
    }
    await post.save();
    return res.json({ status: "Success", data: post });
  } catch (error) {
    console.error("Error in updatePost:", error);
    res.status(500).json({ message: "Error updating post" });
  }
};
export const fetchAllPost = async (req, res) => {
  try {
    const posts = await PostModel.find();
    if (!posts) {
      return res.status(404).json({ message: "No posts found" });
    }
    return res.json({
      status: "Success",
      data: posts, // Trả về danh sách bài đăng với thông tin báo cáo
    });
  } catch (error) {
    res.status(500).json({ message: "Error retrieving posts" });
  }
};
export const provinces = [
  {
    id: 1,
    name: "Hà Nội",
    districts: [
      { id: 101, name: "Ba Đình" },
      { id: 102, name: "Hoàn Kiếm" },
      { id: 103, name: "Tây Hồ" },
      { id: 104, name: "Cầu Giấy" },
      { id: 105, name: "Đống Đa" },
      { id: 106, name: "Hà Đông" },
      { id: 107, name: "Long Biên" },
      { id: 108, name: "Nam Từ Liêm" },
      { id: 109, name: "Bắc Từ Liêm" },
      { id: 110, name: "Sơn Tây" },
      // ... Thêm các quận khác
    ],
  },
  {
    id: 2,
    name: "Hồ Chí Minh",
    districts: [
      { id: 201, name: "Quận 1" },
      { id: 202, name: "Quận 2" },
      { id: 203, name: "Quận 3" },
      { id: 204, name: "Quận 4" },
      { id: 205, name: "Quận 5" },
      { id: 206, name: "Quận 6" },
      { id: 207, name: "Quận 7" },
      { id: 208, name: "Quận 8" },
      { id: 209, name: "Quận 9" },
      // ... Thêm các quận khác
    ],
  },
  {
    id: 3,
    name: "Đà Nẵng",
    districts: [
      { id: 301, name: "Hải Châu" },
      { id: 302, name: "Thanh Khê" },
      { id: 303, name: "Sơn Trà" },
      { id: 304, name: "Ngũ Hành Sơn" },
      { id: 305, name: "Liên Chiểu" },
      { id: 306, name: "Khuê Trung" },

      // ... Thêm các quận khác
    ],
  },
  {
    id: 4,
    name: "Cần Thơ",
    districts: [
      { id: 401, name: "Ninh Kiều" },
      { id: 402, name: "Cái Răng" },
      { id: 403, name: "Bình Thủy" },
      { id: 404, name: "Ô Môn" },
      { id: 405, name: "Thốt Nốt" },
      // ... Thêm các quận khác
    ],
  },
  // ... Thêm các thành phố khác
];

// export const provinces = [
//   { id: 1, name: "Hà Nội" },
//   { id: 2, name: "Hồ Chí Minh" },
//   { id: 3, name: "Đà Nẵng" },
//   { id: 4, name: "Cần Thơ" },
//   { id: 5, name: "Hải Phòng" },
//   { id: 6, name: "Bình Dương" },
//   { id: 7, name: "An Giang" },
//   { id: 8, name: "Bắc Giang" },
//   { id: 9, name: "Bắc Kạn" },
//   { id: 10, name: "Bến Tre" },
//   { id: 11, name: "Bình Định" },
//   { id: 12, name: "Bình Phước" },
//   { id: 13, name: "Bình Thuận" },
//   { id: 14, name: "Cà Mau" },
//   { id: 15, name: "Cao Bằng" },
//   { id: 16, name: "Đắk Lắk" },
//   { id: 17, name: "Đắk Nông" },
//   { id: 18, name: "Điện Biên" },
//   { id: 19, name: "Đồng Nai" },
//   { id: 20, name: "Đồng Tháp" },
//   { id: 21, name: "Gia Lai" },
//   { id: 22, name: "Hà Giang" },
//   { id: 23, name: "Hà Nam" },
//   { id: 24, name: "Hà Tĩnh" },
//   { id: 25, name: "Hải Dương" },
//   { id: 26, name: "Hòa Bình" },
//   { id: 27, name: "Hưng Yên" },
//   { id: 28, name: "Khánh Hòa" },
//   { id: 29, name: "Kiên Giang" },
//   { id: 30, name: "Kon Tum" },
//   { id: 31, name: "Lai Châu" },
//   { id: 32, name: "Lâm Đồng" },
//   { id: 33, name: "Lạng Sơn" },
//   { id: 34, name: "Lào Cai" },
//   { id: 35, name: "Long An" },
//   { id: 36, name: "Nam Định" },
//   { id: 37, name: "Nghệ An" },
//   { id: 38, name: "Ninh Bình" },
//   { id: 39, name: "Ninh Thuận" },
//   { id: 40, name: "Phú Thọ" },
//   { id: 41, name: "Phú Yên" },
//   { id: 42, name: "Quảng Bình" },
//   { id: 43, name: "Quảng Nam" },
//   { id: 44, name: "Quảng Ngãi" },
//   { id: 45, name: "Quảng Ninh" },
//   { id: 46, name: "Sóc Trăng" },
//   { id: 47, name: "Sơn La" },
//   { id: 48, name: "Tây Ninh" },
//   { id: 49, name: "Thái Bình" },
//   { id: 50, name: "Thái Nguyên" },
//   { id: 51, name: "Thanh Hóa" },
//   { id: 52, name: "Thừa Thiên-Huế" },
//   { id: 53, name: "Tiền Giang" },
//   { id: 54, name: "Trà Vinh" },
//   { id: 55, name: "Tuyên Quang" },
//   { id: 56, name: "Vĩnh Long" },
//   { id: 57, name: "Vĩnh Phúc" },
//   { id: 58, name: "Yên Bái" },
// ];
export const reportPost = async (req, res) => {
  const { postId } = req.params;
  const { userId } = req.body;

  try {
    const post = await PostModel.findById(postId);
    if (!post) {
      return res.status(404).json({ message: "Bài viết không tồn tại." });
    }

    // Kiểm tra xem người dùng đã báo cáo bài viết này chưa
    const alreadyReported = post.reports.some(
      (report) => report.reportedBy.toString() === userId
    );
    if (alreadyReported) {
      return res.status(400).json({ message: "Bạn đã báo cáo bài viết này." });
    }

    // Thêm báo cáo vào mảng reports
    post.reports.push({ reportedBy: userId });
    await post.save();

    res.status(200).json({ message: "Bài viết đã được báo cáo thành công." });
  } catch (error) {
    res.status(500).json({ message: "Có lỗi xảy ra khi báo cáo bài viết." });
    console.error(error); // Ghi log lỗi
  }
};
export const getPostbyid = async (req, res) => {
  try {
    const post = await PostModel.findById(req.params.id).populate("userId");
    if (!post) {
      return res.status(404).json({ message: "Post not found" });
    }
    post.views += 1;
    await post.save();

    return res.json({
      status: "Success",
      data: post,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Error" });
  }
};
export const getPostbyidwithoutUser = async (req, res) => {
  try {
    const post = await PostModel.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ message: "Post not found" });
    }
    post.views += 1;
    await post.save();

    return res.json({
      status: "Success",
      data: post,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Error" });
  }
};
export const delete1UserPost = async (req, res) => {
  const { id } = req.params;
  try {
    // Find and delete the post by ID
    const post = await PostModel.findByIdAndDelete(id);
    if (!post) {
      return res.status(404).json({ message: "Post not found" });
    }
    res.status(200).json({ message: "Post deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: "Failed to delete post", error });
  }
};

export const addBookmark = async (req, res) => {
  const { postId } = req.body;
  const userId = req.user?._id || req.body.userId; // Từ token (protectRoute) hoặc body (luồng cũ)

  try {
    // Kiểm tra xem bài viết và người dùng có hợp lệ không
    const post = await PostModel.findById(postId);
    const user = await UserModel.findById(userId);

    if (!post || !user) {
      return res
        .status(404)
        .json({ message: "Bài viết hoặc người dùng không tồn tại" });
    }

    // Kiểm tra xem bài viết đã được đánh dấu trước đó chưa
    const existingBookmark = await MarkModel.findOne({ postId, userId });
    if (existingBookmark) {
      return res
        .status(400)
        .json({ message: "Bài viết đã được đánh dấu trước đó" });
    }

    // Lưu bài viết vào danh sách đánh dấu
    const newBookmark = new MarkModel({ postId, userId });
    await newBookmark.save();

    res.status(201).json({ message: "Đánh dấu thành công" });
  } catch (error) {
    res.status(500).json({ message: "Lỗi hệ thống", error });
  }
};
export const deleteMark = async (req, res) => {
  const { postId } = req.params;
  const userId = req.user?._id || req.body?.userId; // Từ token (protectRoute) hoặc body (luồng cũ)

  try {
    // Kiểm tra xem bài viết có trong danh sách đánh dấu của người dùng không
    const bookmark = await MarkModel.findOneAndDelete({ postId, userId });
    if (!bookmark) {
      return res
        .status(404)
        .json({ message: "Bài viết không có trong danh sách đánh dấu" });
    }

    // Xóa bài viết khỏi danh sách đánh dấu
    res.status(200).json({ message: "Đã xóa khỏi danh sách đánh dấu" });
  } catch (error) {
    res.status(500).json({ message: "Lỗi hệ thống", error });
  }
};
export const getBookmarks = async (req, res) => {
  const { userId, postId } = req.params; // Extract both userId and postId from the request params

  // Validate userId
  if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
    return res
      .status(400)
      .json({ success: false, message: "Invalid or missing userId" });
  }

  // Validate postId if needed (optional)
  if (!postId || !mongoose.Types.ObjectId.isValid(postId)) {
    return res
      .status(400)
      .json({ success: false, message: "Invalid or missing postId" });
  }

  try {
    // Lấy danh sách các bài viết đã bookmark bởi userId và postId
    const bookmarks = await MarkModel.find({ userId, postId }).populate(
      "postId"
    );

    res.status(200).json({ success: true, bookmarks });
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ success: false, message: "Lỗi khi lấy danh sách bookmark" });
  }
};

// Danh sách bookmark (wishlist) của user đang đăng nhập — cho User Dashboard
export const getMyBookmarks = async (req, res) => {
  try {
    const userId = req.user?._id;
    const bookmarks = await MarkModel.find({ userId })
      .populate("postId")
      .sort({ createdAt: -1 });
    res.status(200).json({ success: true, bookmarks });
  } catch (error) {
    console.error("Error in getMyBookmarks:", error);
    res
      .status(500)
      .json({ success: false, message: "Lỗi khi lấy danh sách bookmark" });
  }
};

export const checkBookmarkStatus = async (req, res) => {
  const { postId } = req.params;
  const { userId } = req.query;

  try {
    // Kiểm tra bài viết có trong danh sách đánh dấu của người dùng không
    const bookmark = await MarkModel.findOne({ postId, userId });
    if (bookmark) {
      return res.status(200).json({ isBookmarked: true });
    }

    res.status(200).json({ isBookmarked: false });
  } catch (error) {
    res.status(500).json({ message: "Lỗi hệ thống", error });
  }
};
