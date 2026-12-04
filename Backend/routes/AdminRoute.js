import express from "express";
import {
  allchatUser,
  banUsers,
  blockUser,
  deleteMessage,
  deletePostAdmin,
  getAllMessages,
  getAllSeller,
  getAllUsers,
  getUserById,
  moderatePost,
} from "../Controllers/AdminController.js";
import { adminOnly } from "../lib/admin.js";

const router = express.Router();

// Toàn bộ route admin đều yêu cầu đăng nhập + role admin
router.use(...adminOnly);

router.get("/users", getAllUsers);
router.get("/sellers", getAllSeller);
router.get("/users/:userId", getUserById);
router.put("/users/:userId/block", blockUser);
router.put("/users/:userId/chat-block", allchatUser);
router.post("/ban", banUsers);
router.patch("/posts/:postId/moderation", moderatePost);
router.delete("/posts/:postId", deletePostAdmin);
router.get("/messages", getAllMessages);
router.delete("/messages/:id", deleteMessage);

export default router;
