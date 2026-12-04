import mongoose from "mongoose";
import UserModel from "../models/userModel.js";
import PostModel from "../models/postModel.js";
import OrderModel from "../models/orderModel.js";
import TransactionModel from "../models/transactionModel.js";
import MarkModel from "../models/markModel.js";
import ExchangeRequestModel from "../models/exchangeRequestModel.js";

// Thống kê cho Dashboard — mọi con số đều query trực tiếp từ MongoDB,
// không dùng số liệu giả. Chưa có dữ liệu thì trả 0 / mảng rỗng (empty state ở frontend).

const AVAILABLE_STATUSES = ["AVAILABLE", "active"];
const COMPLETED_STATUSES = ["COMPLETED", "archived"];

// Đếm số giao dịch đã hoàn tất: transaction payment status=completed
// + đơn hàng đã giao (delivered) + Exchange/Give requests COMPLETED (Phase 4).
const countCompletedTransactions = async (extraFilter = {}) => {
  const [txCount, orderCount, exchangeCount] = await Promise.all([
    TransactionModel.countDocuments({ status: "completed", ...extraFilter }),
    OrderModel.countDocuments({ status: "delivered" }),
    ExchangeRequestModel.countDocuments({ status: "COMPLETED" }),
  ]);
  return txCount + orderCount + exchangeCount;
};

// Tăng trưởng theo tháng trong N tháng gần nhất cho 1 model (dựa trên createdAt)
const monthlySeries = async (Model, months = 6, match = {}) => {
  const start = new Date();
  start.setMonth(start.getMonth() - (months - 1), 1);
  start.setHours(0, 0, 0, 0);
  const rows = await Model.aggregate([
    { $match: { ...match, createdAt: { $gte: start } } },
    {
      $group: {
        _id: {
          year: { $year: "$createdAt" },
          month: { $month: "$createdAt" },
        },
        count: { $sum: 1 },
      },
    },
    { $sort: { "_id.year": 1, "_id.month": 1 } },
  ]);
  const series = [];
  const cursor = new Date(start);
  for (let i = 0; i < months; i++) {
    const year = cursor.getFullYear();
    const month = cursor.getMonth() + 1;
    const found = rows.find((r) => r._id.year === year && r._id.month === month);
    series.push({
      month: `${year}-${String(month).padStart(2, "0")}`,
      count: found ? found.count : 0,
    });
    cursor.setMonth(cursor.getMonth() + 1);
  }
  return series;
};

// GET /api/stats/admin — chỉ admin
export const getAdminStats = async (req, res) => {
  try {
    const [
      totalUsers,
      totalProducts,
      availableProducts,
      completedTransactions,
      pendingModeration,
      pendingExchangeRequests,
      reportedProducts,
      listingTypeRows,
      categoryRows,
      userGrowth,
      productListings,
      recentUsers,
      recentPosts,
      recentReports,
    ] = await Promise.all([
      UserModel.countDocuments(),
      PostModel.countDocuments(),
      PostModel.countDocuments({
        status: { $in: AVAILABLE_STATUSES },
        isAvailable: true,
      }),
      countCompletedTransactions(),
      PostModel.countDocuments({ moderationStatus: "pending" }),
      ExchangeRequestModel.countDocuments({ status: "PENDING" }),
      PostModel.countDocuments({ "reports.0": { $exists: true } }),
      PostModel.aggregate([
        { $group: { _id: "$listingType", count: { $sum: 1 } } },
      ]),
      PostModel.aggregate([
        { $group: { _id: "$category", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ]),
      monthlySeries(UserModel),
      monthlySeries(PostModel),
      UserModel.find()
        .select("username email role createdAt")
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      PostModel.find()
        .select("title listingType status moderationStatus createdAt userId")
        .populate("userId", "username")
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      PostModel.find({ "reports.0": { $exists: true } })
        .select("title reports createdAt")
        .sort({ updatedAt: -1 })
        .limit(5)
        .lean(),
    ]);

    const distribution = { GIVE: 0, SWAP: 0, SELL: 0 };
    for (const row of listingTypeRows) {
      if (row._id && distribution[row._id] !== undefined) {
        distribution[row._id] = row.count;
      } else if (row._id) {
        distribution[row._id] = row.count;
      }
    }

    res.json({
      status: "Success",
      data: {
        totalUsers,
        totalProducts,
        availableProducts,
        completedTransactions,
        pendingRequests: pendingModeration + pendingExchangeRequests,
        pendingModeration,
        pendingExchangeRequests,
        reportedProducts,
        listingDistribution: distribution,
        popularCategories: categoryRows.map((r) => ({
          category: r._id,
          count: r.count,
        })),
        userGrowth,
        productListings,
        transactionTrends: await monthlySeries(TransactionModel, 6, {
          status: "completed",
        }),
        recentActivities: {
          newUsers: recentUsers,
          newPosts: recentPosts,
          reports: recentReports,
        },
      },
    });
  } catch (error) {
    console.error("Error in getAdminStats:", error);
    res.status(500).json({ message: "Error retrieving admin stats" });
  }
};

// GET /api/stats/me — thống kê cá nhân của user đang đăng nhập
export const getUserStats = async (req, res) => {
  try {
    const userId = req.user._id;
    const [
      myListings,
      activeListings,
      completedOrders,
      pendingOrders,
      wishlistCount,
      recentListings,
    ] = await Promise.all([
      PostModel.countDocuments({ userId }),
      PostModel.countDocuments({
        userId,
        status: { $in: AVAILABLE_STATUSES },
        isAvailable: true,
      }),
      OrderModel.countDocuments({
        $or: [{ buyerId: userId }, { sellerId: userId }],
        status: "delivered",
      }),
      OrderModel.countDocuments({
        $or: [{ buyerId: userId }, { sellerId: userId }],
        status: "pending",
      }),
      MarkModel.countDocuments({ userId }),
      PostModel.find({ userId })
        .select("title listingType status price createdAt")
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
    ]);

    res.json({
      status: "Success",
      data: {
        myListings,
        activeListings,
        completedTransactions: completedOrders,
        pendingRequests: pendingOrders,
        wishlistCount,
        recentListings,
      },
    });
  } catch (error) {
    console.error("Error in getUserStats:", error);
    res.status(500).json({ message: "Error retrieving user stats" });
  }
};

// GET /api/stats/sustainability — tác động tái sử dụng, query thật từ posts/orders
export const getSustainabilityStats = async (req, res) => {
  try {
    const [
      completedPosts,
      givenPosts,
      swappedPosts,
      soldItems,
      participants,
      categoryRows,
      reuseTrend,
      completedRequests,
      givenRequests,
      swappedRequests,
    ] = await Promise.all([
      PostModel.countDocuments({ status: { $in: COMPLETED_STATUSES } }),
      PostModel.countDocuments({
        listingType: "GIVE",
        status: { $in: COMPLETED_STATUSES },
      }),
      PostModel.countDocuments({
        listingType: "SWAP",
        status: { $in: COMPLETED_STATUSES },
      }),
      PostModel.countDocuments({
        listingType: "SELL",
        status: { $in: COMPLETED_STATUSES },
      }),
      PostModel.distinct("userId").then((ids) => ids.length),
      PostModel.aggregate([
        { $match: { status: { $in: COMPLETED_STATUSES } } },
        { $group: { _id: "$category", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 5 },
      ]),
      monthlySeries(PostModel, 6, { status: { $in: COMPLETED_STATUSES } }),
      ExchangeRequestModel.countDocuments({ status: "COMPLETED" }),
      ExchangeRequestModel.countDocuments({
        type: "GIVE",
        status: "COMPLETED",
      }),
      ExchangeRequestModel.countDocuments({
        type: "SWAP",
        status: "COMPLETED",
      }),
    ]);
    // Tổng tái sử dụng = bài đăng hoàn tất (luồng cũ) + yêu cầu GIVE/SWAP hoàn tất (Phase 4)
    const reusedItems = completedPosts + completedRequests;
    const givenItems = givenPosts + givenRequests;
    const swappedItems = swappedPosts + swappedRequests;

    res.json({
      status: "Success",
      data: {
        totalReusedItems: reusedItems,
        totalGivenItems: givenItems,
        totalExchangedItems: swappedItems,
        totalSoldItems: soldItems,
        totalParticipants: participants,
        topReusedCategories: categoryRows.map((r) => ({
          category: r._id,
          count: r.count,
        })),
        reuseTrend,
      },
    });
  } catch (error) {
    console.error("Error in getSustainabilityStats:", error);
    res.status(500).json({ message: "Error retrieving sustainability stats" });
  }
};
