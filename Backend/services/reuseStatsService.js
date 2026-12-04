import User from '../models/userModel.js';
import PostModel from '../models/postModel.js';
import OrderModel from '../models/orderModel.js';
import TransactionModel from '../models/transactionModel.js';
import MarkModel from '../models/markModel.js';
import ExchangeRequestModel from '../models/exchangeRequestModel.js';

// ReUseHub dashboard statistics behind GraphQL (myStats / myListings /
// myBookmarks / adminStats / sustainabilityStats).
//
// This is a straight port of the retired REST controller
// Backend/Controllers/StatsController.js — every number is queried live
// from MongoDB, nothing is fabricated; empty collections yield 0 / [].
// One deliberate mapping: the booted app's User model has `name`/`isAdmin`
// (no `username`/`role`), so recent-user rows expose username=name and
// role = isAdmin ? 'admin' : 'user' for the dashboard UI.

const AVAILABLE_STATUSES = ['AVAILABLE', 'active'];
const COMPLETED_STATUSES = ['COMPLETED', 'archived'];

// Completed transactions = completed payments + delivered orders
// + completed GIVE/SWAP exchange requests.
const countCompletedTransactions = async (extraFilter = {}) => {
  const [txCount, orderCount, exchangeCount] = await Promise.all([
    TransactionModel.countDocuments({ status: 'completed', ...extraFilter }),
    OrderModel.countDocuments({ status: 'delivered' }),
    ExchangeRequestModel.countDocuments({ status: 'COMPLETED' }),
  ]);
  return txCount + orderCount + exchangeCount;
};

// Monthly series for the last N months (by createdAt), zero-filled.
const monthlySeries = async (Model, months = 6, match = {}) => {
  const start = new Date();
  start.setMonth(start.getMonth() - (months - 1), 1);
  start.setHours(0, 0, 0, 0);
  const rows = await Model.aggregate([
    { $match: { ...match, createdAt: { $gte: start } } },
    {
      $group: {
        _id: {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' },
        },
        count: { $sum: 1 },
      },
    },
    { $sort: { '_id.year': 1, '_id.month': 1 } },
  ]);
  const series = [];
  const cursor = new Date(start);
  for (let i = 0; i < months; i++) {
    const year = cursor.getFullYear();
    const month = cursor.getMonth() + 1;
    const found = rows.find((r) => r._id.year === year && r._id.month === month);
    series.push({
      month: `${year}-${String(month).padStart(2, '0')}`,
      count: found ? found.count : 0,
    });
    cursor.setMonth(cursor.getMonth() + 1);
  }
  return series;
};

const iso = (value) => (value ? new Date(value).toISOString() : null);

// ---- personal dashboard (UserDashboard) -----------------------------------

export const myStats = async (user) => {
  const userId = user._id;
  const [
    myListings,
    activeListings,
    completedTransactions,
    pendingRequests,
    wishlistCount,
  ] = await Promise.all([
    PostModel.countDocuments({ userId }),
    PostModel.countDocuments({
      userId,
      status: { $in: AVAILABLE_STATUSES },
      isAvailable: true,
    }),
    OrderModel.countDocuments({
      $or: [{ buyerId: userId }, { sellerId: userId }],
      status: 'delivered',
    }),
    OrderModel.countDocuments({
      $or: [{ buyerId: userId }, { sellerId: userId }],
      status: 'pending',
    }),
    MarkModel.countDocuments({ userId }),
  ]);
  return {
    myListings,
    activeListings,
    completedTransactions,
    pendingRequests,
    wishlistCount,
  };
};

export const myListings = async (user, limit = 10) => {
  const safeLimit = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
  const posts = await PostModel.find({ userId: user._id })
    .sort({ createdAt: -1 })
    .limit(safeLimit)
    .lean();
  return posts.map((p) => ({ ...p, createdAt: iso(p.createdAt) }));
};

export const myBookmarks = async (user) => {
  const marks = await MarkModel.find({ userId: user._id })
    .sort({ createdAt: -1 })
    .populate('postId')
    .lean();
  return marks.map((m) => ({
    _id: m._id,
    post: m.postId
      ? { ...m.postId, createdAt: iso(m.postId.createdAt) }
      : null,
  }));
};

// ---- admin dashboard (AdminDashboard) -------------------------------------

export const adminStats = async () => {
  const [
    totalUsers,
    totalProducts,
    availableProducts,
    completedTransactions,
    pendingModeration,
    pendingExchangeRequests,
    reportedProducts,
    statusAvailable,
    statusReserved,
    statusCompleted,
    statusHidden,
    listingTypeRows,
    categoryRows,
    userGrowth,
    productListings,
    recentUsers,
    recentPosts,
    recentReports,
  ] = await Promise.all([
    User.countDocuments(),
    PostModel.countDocuments(),
    PostModel.countDocuments({
      status: { $in: AVAILABLE_STATUSES },
      isAvailable: true,
    }),
    countCompletedTransactions(),
    PostModel.countDocuments({ moderationStatus: 'pending' }),
    ExchangeRequestModel.countDocuments({ status: 'PENDING' }),
    PostModel.countDocuments({ 'reports.0': { $exists: true } }),
    PostModel.countDocuments({ status: { $in: AVAILABLE_STATUSES } }),
    PostModel.countDocuments({ status: 'RESERVED' }),
    PostModel.countDocuments({ status: { $in: COMPLETED_STATUSES } }),
    PostModel.countDocuments({ status: { $in: ['HIDDEN', 'deleted'] } }),
    PostModel.aggregate([
      { $group: { _id: '$listingType', count: { $sum: 1 } } },
    ]),
    PostModel.aggregate([
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]),
    monthlySeries(User),
    monthlySeries(PostModel),
    User.find()
      .select('name email isAdmin createdAt')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
    PostModel.find()
      .select('title listingType status createdAt')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
    PostModel.find({ 'reports.0': { $exists: true } })
      .select('title reports createdAt')
      .sort({ updatedAt: -1 })
      .limit(5)
      .lean(),
  ]);

  const distribution = { GIVE: 0, SWAP: 0, SELL: 0 };
  for (const row of listingTypeRows) {
    if (row._id) distribution[row._id] = row.count;
  }

  return {
    totalUsers,
    totalProducts,
    availableProducts,
    completedTransactions,
    pendingRequests: pendingModeration + pendingExchangeRequests,
    reportedProducts,
    statusCounts: {
      available: statusAvailable,
      reserved: statusReserved,
      completed: statusCompleted,
      hidden: statusHidden,
      pending: pendingModeration,
    },
    listingDistribution: distribution,
    popularCategories: categoryRows.map((r) => ({
      category: r._id,
      count: r.count,
    })),
    userGrowth,
    productListings,
    recentActivities: {
      newUsers: recentUsers.map((u) => ({
        _id: u._id,
        username: u.name,
        role: u.isAdmin ? 'admin' : 'user',
        createdAt: iso(u.createdAt),
      })),
      newPosts: recentPosts.map((p) => ({
        _id: p._id,
        title: p.title,
        listingType: p.listingType,
        status: p.status,
        createdAt: iso(p.createdAt),
      })),
      reports: recentReports.map((p) => ({
        _id: p._id,
        title: p.title,
        reportsCount: Array.isArray(p.reports) ? p.reports.length : 0,
        createdAt: iso(p.createdAt),
      })),
    },
  };
};

// ---- sustainability dashboard (SustainabilityDashboard) -------------------

export const sustainabilityStats = async () => {
  const [
    completedPosts,
    givenPosts,
    swappedPosts,
    participants,
    categoryRows,
    reuseTrend,
    completedRequests,
    givenRequests,
    swappedRequests,
  ] = await Promise.all([
    PostModel.countDocuments({ status: { $in: COMPLETED_STATUSES } }),
    PostModel.countDocuments({
      listingType: 'GIVE',
      status: { $in: COMPLETED_STATUSES },
    }),
    PostModel.countDocuments({
      listingType: 'SWAP',
      status: { $in: COMPLETED_STATUSES },
    }),
    PostModel.distinct('userId').then((ids) => ids.length),
    PostModel.aggregate([
      { $match: { status: { $in: COMPLETED_STATUSES } } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 5 },
    ]),
    monthlySeries(PostModel, 6, { status: { $in: COMPLETED_STATUSES } }),
    ExchangeRequestModel.countDocuments({ status: 'COMPLETED' }),
    ExchangeRequestModel.countDocuments({
      type: 'GIVE',
      status: 'COMPLETED',
    }),
    ExchangeRequestModel.countDocuments({
      type: 'SWAP',
      status: 'COMPLETED',
    }),
  ]);

  return {
    totalReusedItems: completedPosts + completedRequests,
    totalGivenItems: givenPosts + givenRequests,
    totalExchangedItems: swappedPosts + swappedRequests,
    totalParticipants: participants,
    topReusedCategories: categoryRows.map((r) => ({
      category: r._id,
      count: r.count,
    })),
    reuseTrend,
  };
};
