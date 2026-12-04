import mongoose from 'mongoose';
import PostModel from '../models/postModel.js';
import ExchangeRequestModel from '../models/exchangeRequestModel.js';
import { badInput, forbidden, notFound } from './helpers.js';

// Nghiệp vụ bài đăng ReUseHub (MarketplacePost) + yêu cầu trao đổi cho GraphQL.
// Trước đây các luồng này chỉ có ở REST controller cũ (không còn được mount);
// nay nối lại qua GraphQL để cả user (đăng bài, gửi yêu cầu) lẫn admin
// (quản lý, kiểm duyệt) dùng được trên app đang chạy.

const AVAILABLE_STATUSES = ['AVAILABLE', 'active'];
const LISTING_TYPES = ['GIVE', 'SWAP', 'SELL'];
const CONDITIONS = ['NEW', 'LIKE_NEW', 'GOOD', 'FAIR', 'NEEDS_REPAIR', 'new', 'used'];

const iso = (d) => (d ? new Date(d).toISOString() : null);

export const serializePost = (post) => {
  if (!post) return null;
  const owner = post.userId && typeof post.userId === 'object' ? post.userId : null;
  return {
    _id: post._id,
    title: post.title,
    description: post.description || '',
    category: post.category,
    listingType: post.listingType,
    price: post.price || 0,
    condition: post.condition || 'GOOD',
    images: Array.isArray(post.images) ? post.images : [],
    location: post.location || '',
    status: post.status,
    moderationStatus: post.moderationStatus || 'pending',
    isAvailable: post.isAvailable !== false,
    views: post.views || 0,
    reportsCount: Array.isArray(post.reports) ? post.reports.length : 0,
    ownerId: owner ? owner._id : post.userId || null,
    ownerName: owner ? owner.name : null,
    createdAt: iso(post.createdAt),
    updatedAt: iso(post.updatedAt),
  };
};

const populateOwner = (query) => query.populate('userId', 'name email');

const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const validatePostInput = (input, { partial = false } = {}) => {
  if (!partial || input.title !== undefined) {
    if (!input.title || !String(input.title).trim()) throw badInput('Thiếu tiêu đề bài đăng');
  }
  if (!partial || input.description !== undefined) {
    if (!input.description || !String(input.description).trim()) {
      throw badInput('Thiếu mô tả bài đăng');
    }
  }
  if (!partial || input.category !== undefined) {
    if (input.category === undefined || input.category === null || Number.isNaN(Number(input.category))) {
      throw badInput('Thiếu danh mục bài đăng');
    }
  }
  if (input.listingType !== undefined && !LISTING_TYPES.includes(input.listingType)) {
    throw badInput('Hình thức bài đăng không hợp lệ (GIVE/SWAP/SELL)');
  }
  if (input.condition !== undefined && !CONDITIONS.includes(input.condition)) {
    throw badInput('Tình trạng món đồ không hợp lệ');
  }
  if (input.price !== undefined && (Number.isNaN(Number(input.price)) || Number(input.price) < 0)) {
    throw badInput('Giá không hợp lệ');
  }
};

const findPostOr404 = async (id) => {
  if (!mongoose.isValidObjectId(id)) throw notFound('Không tìm thấy bài đăng');
  const post = await populateOwner(PostModel.findById(id));
  if (!post) throw notFound('Không tìm thấy bài đăng');
  return post;
};

// ---------------- queries ----------------

// Danh sách công khai: chỉ bài đã duyệt + đang hiển thị.
export const browsePosts = async ({ keyword, category, listingType, limit = 60 } = {}) => {
  const filter = {
    moderationStatus: 'approved',
    status: { $in: AVAILABLE_STATUSES },
  };
  if (keyword) filter.title = { $regex: escapeRegex(keyword), $options: 'i' };
  if (category !== undefined && category !== null) filter.category = Number(category);
  if (listingType) filter.listingType = listingType;
  const posts = await populateOwner(
    PostModel.find(filter).sort({ createdAt: -1 }).limit(Math.min(limit, 200))
  ).lean();
  return posts.map(serializePost);
};

// Danh sách cho admin: lọc tự do theo trạng thái/kiểm duyệt/hình thức.
export const adminPosts = async ({ keyword, status, moderationStatus, listingType, limit = 100 } = {}) => {
  const filter = {};
  if (keyword) filter.title = { $regex: escapeRegex(keyword), $options: 'i' };
  if (status) filter.status = status;
  if (moderationStatus) filter.moderationStatus = moderationStatus;
  if (listingType) filter.listingType = listingType;
  const posts = await populateOwner(
    PostModel.find(filter).sort({ createdAt: -1 }).limit(Math.min(limit, 300))
  ).lean();
  return posts.map(serializePost);
};

export const postById = async (id, user) => {
  const post = await findPostOr404(id);
  const isOwner = user && String(post.userId?._id || post.userId) === String(user._id);
  const isAdmin = user && user.isAdmin;
  if (!isOwner && !isAdmin && post.moderationStatus !== 'approved') {
    throw notFound('Không tìm thấy bài đăng');
  }
  return serializePost(post.toObject ? post.toObject() : post);
};

// ---------------- mutations: posts ----------------

export const createPost = async (input, user) => {
  validatePostInput(input);
  const post = await PostModel.create({
    userId: user._id,
    title: String(input.title).trim(),
    description: String(input.description).trim(),
    category: Number(input.category),
    listingType: input.listingType || 'SELL',
    // Bài TẶNG thì giá luôn 0
    price: input.listingType === 'GIVE' ? 0 : Number(input.price || 0),
    condition: input.condition || 'GOOD',
    images: Array.isArray(input.images) ? input.images.filter(Boolean) : [],
    location: input.location || '',
    contact: input.contact || '',
    status: 'AVAILABLE',
    // Admin đăng thì duyệt luôn; user đăng phải qua kiểm duyệt
    moderationStatus: user.isAdmin ? 'approved' : 'pending',
    isAvailable: true,
  });
  const populated = await populateOwner(PostModel.findById(post._id)).lean();
  return serializePost(populated);
};

export const updatePost = async (id, input, user) => {
  const post = await findPostOr404(id);
  const isOwner = String(post.userId?._id || post.userId) === String(user._id);
  if (!isOwner && !user.isAdmin) throw forbidden('Bạn không có quyền sửa bài đăng này');
  validatePostInput(input, { partial: true });
  const patch = {};
  for (const key of ['title', 'description', 'location', 'contact', 'condition', 'listingType']) {
    if (input[key] !== undefined) patch[key] = input[key];
  }
  if (input.category !== undefined) patch.category = Number(input.category);
  if (input.images !== undefined) patch.images = input.images.filter(Boolean);
  if (input.price !== undefined || input.listingType !== undefined) {
    const type = input.listingType || post.listingType;
    patch.price = type === 'GIVE' ? 0 : Number(input.price !== undefined ? input.price : post.price || 0);
  }
  // User sửa bài đã duyệt thì phải duyệt lại; admin sửa thì giữ nguyên trạng thái duyệt
  if (!user.isAdmin && post.moderationStatus === 'approved') {
    patch.moderationStatus = 'pending';
  }
  await PostModel.updateOne({ _id: id }, { $set: patch });
  const updated = await populateOwner(PostModel.findById(id)).lean();
  return serializePost(updated);
};

export const deletePost = async (id, user) => {
  const post = await findPostOr404(id);
  const isOwner = String(post.userId?._id || post.userId) === String(user._id);
  if (!isOwner && !user.isAdmin) throw forbidden('Bạn không có quyền xoá bài đăng này');
  await PostModel.deleteOne({ _id: id });
  return { msg: 'Đã xoá bài đăng' };
};

// action: APPROVE | REJECT | HIDE | RESTORE (chỉ admin)
export const moderatePost = async (id, action) => {
  const post = await findPostOr404(id);
  const patch = {};
  if (action === 'APPROVE') {
    patch.moderationStatus = 'approved';
    if (post.status !== 'COMPLETED') patch.status = 'AVAILABLE';
    patch.isAvailable = true;
  } else if (action === 'REJECT') {
    patch.moderationStatus = 'rejected';
    patch.isAvailable = false;
  } else if (action === 'HIDE') {
    patch.status = 'HIDDEN';
    patch.isAvailable = false;
  } else if (action === 'RESTORE') {
    patch.status = 'AVAILABLE';
    patch.isAvailable = true;
    if (post.moderationStatus === 'rejected') patch.moderationStatus = 'approved';
  } else {
    throw badInput('Hành động kiểm duyệt không hợp lệ');
  }
  await PostModel.updateOne({ _id: id }, { $set: patch });
  const updated = await populateOwner(PostModel.findById(id)).lean();
  return serializePost(updated);
};

export const clearPostReports = async (id) => {
  await findPostOr404(id);
  await PostModel.updateOne({ _id: id }, { $set: { reports: [] } });
  const updated = await populateOwner(PostModel.findById(id)).lean();
  return serializePost(updated);
};

// ---------------- exchange requests ----------------

export const serializeRequest = (req) => {
  if (!req) return null;
  const person = (v) => (v && typeof v === 'object' ? { id: v._id, name: v.name } : { id: v || null, name: null });
  const postRef = (v) => (v && typeof v === 'object' ? { id: v._id, title: v.title } : { id: v || null, title: null });
  const sender = person(req.senderId);
  const receiver = person(req.receiverId);
  const post = postRef(req.postId);
  const offered = req.offeredPostId ? postRef(req.offeredPostId) : null;
  return {
    _id: req._id,
    type: req.type,
    status: req.status,
    message: req.message || '',
    senderId: sender.id,
    senderName: sender.name,
    receiverId: receiver.id,
    receiverName: receiver.name,
    postId: post.id,
    postTitle: post.title,
    offeredPostId: offered ? offered.id : null,
    offeredPostTitle: offered ? offered.title : null,
    createdAt: iso(req.createdAt),
  };
};

const populateRequest = (query) =>
  query
    .populate('senderId', 'name email')
    .populate('receiverId', 'name email')
    .populate('postId', 'title')
    .populate('offeredPostId', 'title');

export const createExchangeRequest = async ({ postId, offeredPostId, message }, user) => {
  const post = await findPostOr404(postId);
  if (String(post.userId?._id || post.userId) === String(user._id)) {
    throw badInput('Bạn không thể gửi yêu cầu cho bài đăng của chính mình');
  }
  if (post.listingType === 'SELL') {
    throw badInput('Bài đăng bán dùng luồng mua hàng, không gửi yêu cầu trao đổi');
  }
  if (post.moderationStatus !== 'approved') throw badInput('Bài đăng chưa được duyệt');
  let offered = null;
  if (post.listingType === 'SWAP') {
    if (!offeredPostId) throw badInput('Bài trao đổi cần chọn món đồ bạn mang ra đổi');
    offered = await findPostOr404(offeredPostId);
    if (String(offered.userId?._id || offered.userId) !== String(user._id)) {
      throw badInput('Món đồ mang ra đổi phải là bài đăng của bạn');
    }
  }
  const dup = await ExchangeRequestModel.findOne({
    senderId: user._id,
    postId: post._id,
    status: 'PENDING',
  });
  if (dup) throw badInput('Bạn đã có một yêu cầu đang chờ cho bài đăng này');
  const created = await ExchangeRequestModel.create({
    type: post.listingType,
    senderId: user._id,
    receiverId: post.userId?._id || post.userId,
    postId: post._id,
    offeredPostId: offered ? offered._id : null,
    message: message || '',
    status: 'PENDING',
  });
  const populated = await populateRequest(ExchangeRequestModel.findById(created._id)).lean();
  return serializeRequest(populated);
};

// scope: INCOMING (đến tôi) | OUTGOING (tôi gửi) | ALL (admin)
export const listExchangeRequests = async ({ scope = 'INCOMING', status } = {}, user) => {
  const filter = {};
  if (scope === 'ALL') {
    if (!user.isAdmin) throw forbidden('Chỉ admin mới xem được toàn bộ yêu cầu');
  } else if (scope === 'OUTGOING') {
    filter.senderId = user._id;
  } else {
    filter.receiverId = user._id;
  }
  if (status) filter.status = status;
  const rows = await populateRequest(
    ExchangeRequestModel.find(filter).sort({ createdAt: -1 }).limit(200)
  ).lean();
  return rows.map(serializeRequest);
};

// action: ACCEPT | REJECT | COMPLETE | CANCEL
export const respondExchangeRequest = async (id, action, user) => {
  if (!mongoose.isValidObjectId(id)) throw notFound('Không tìm thấy yêu cầu');
  const reqDoc = await ExchangeRequestModel.findById(id);
  if (!reqDoc) throw notFound('Không tìm thấy yêu cầu');
  const isSender = String(reqDoc.senderId) === String(user._id);
  const isReceiver = String(reqDoc.receiverId) === String(user._id);
  if (!isSender && !isReceiver && !user.isAdmin) {
    throw forbidden('Bạn không liên quan tới yêu cầu này');
  }

  const post = await PostModel.findById(reqDoc.postId);
  if (action === 'ACCEPT') {
    if (!isReceiver && !user.isAdmin) throw forbidden('Chỉ người nhận yêu cầu mới chấp nhận được');
    if (reqDoc.status !== 'PENDING') throw badInput('Yêu cầu không còn ở trạng thái chờ');
    reqDoc.status = 'ACCEPTED';
    if (post) await PostModel.updateOne({ _id: post._id }, { $set: { status: 'RESERVED' } });
  } else if (action === 'REJECT') {
    if (!isReceiver && !user.isAdmin) throw forbidden('Chỉ người nhận yêu cầu mới từ chối được');
    if (reqDoc.status !== 'PENDING' && reqDoc.status !== 'ACCEPTED') {
      throw badInput('Yêu cầu đã kết thúc');
    }
    if (reqDoc.status === 'ACCEPTED' && post && post.status === 'RESERVED') {
      await PostModel.updateOne({ _id: post._id }, { $set: { status: 'AVAILABLE' } });
    }
    reqDoc.status = 'REJECTED';
  } else if (action === 'CANCEL') {
    if (!isSender && !user.isAdmin) throw forbidden('Chỉ người gửi mới huỷ được yêu cầu');
    if (reqDoc.status !== 'PENDING' && reqDoc.status !== 'ACCEPTED') {
      throw badInput('Yêu cầu đã kết thúc');
    }
    if (reqDoc.status === 'ACCEPTED' && post && post.status === 'RESERVED') {
      await PostModel.updateOne({ _id: post._id }, { $set: { status: 'AVAILABLE' } });
    }
    reqDoc.status = 'CANCELLED';
  } else if (action === 'COMPLETE') {
    if (reqDoc.status !== 'ACCEPTED') throw badInput('Chỉ hoàn tất được yêu cầu đã chấp nhận');
    reqDoc.status = 'COMPLETED';
    reqDoc.completedAt = new Date();
    if (post) {
      await PostModel.updateOne(
        { _id: post._id },
        { $set: { status: 'COMPLETED', isAvailable: false } }
      );
    }
  } else {
    throw badInput('Hành động không hợp lệ');
  }
  await reqDoc.save();
  const populated = await populateRequest(ExchangeRequestModel.findById(id)).lean();
  return serializeRequest(populated);
};
