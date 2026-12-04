import express from "express";
import {
  addBookmark,
  checkBookmarkStatus,
  createPost,
  delete1UserPost,
  deleteMark,
  fetchAllPost,
  getAllPosts,
  getBookmarks,
  getMyBookmarks,
  getPostbyid,
  getPostbyidwithoutUser,
  getPostsByUser,
  reportPost,
  updatePost,
} from "../Controllers/PostController.js";
import { uploadMiddleware } from "../lib/multer.js";
import { protectRoute } from "../lib/check.js";

const router = express.Router();

// --- Route tĩnh / nhiều segment phải khai báo trước "/:id" ---
router.get("/allProducts", getAllPosts); // Danh sách + filter + pagination
router.get("/fetchAll", fetchAllPost);
router.get("/user/:userId", getPostsByUser);

// Bookmark (frontend gọi: POST /post/bookmark, DELETE /post/bookmark/:postId,
// GET /post/bookmark/:postId?userId=, GET /post/:postId/bookmarks/:userId)
router.get("/bookmarks", protectRoute, getMyBookmarks);
router.post("/bookmark", protectRoute, addBookmark);
router.delete("/bookmark/:postId", protectRoute, deleteMark);
router.get("/bookmark/:postId", checkBookmarkStatus);
router.get("/:postId/bookmarks/:userId", getBookmarks);

// Tạo / sửa / xoá bài đăng
router.post("/posts", protectRoute, uploadMiddleware, createPost); // Để tạo bài viết
router.put("/:id", protectRoute, updatePost);
router.delete("/:id", protectRoute, delete1UserPost);

// Báo cáo bài viết
router.post("/report/:postId", protectRoute, reportPost);

// Chi tiết bài đăng (đặt cuối vì "/:id" nuốt mọi segment đơn)
router.get("/:id", getPostbyid);
router.get("/:id/public", getPostbyidwithoutUser);

export default router;
