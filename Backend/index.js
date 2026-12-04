import dotenv from "dotenv";
dotenv.config();

import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import { connectDB } from "./config/db.js";
import { app, server } from "./lib/socket.js";
import authRoute from "./routes/AuthRoute.js";
import userRoute from "./routes/UserRoute.js";
import postRoute from "./routes/PostRoute.js";
import messageRoute from "./routes/MessageRoute.js";
import transactionRoute from "./routes/TransactionRoute.js";
import adminRoute from "./routes/AdminRoute.js";
import statsRoute from "./routes/StatsRoute.js";
import exchangeRoute from "./routes/ExchangeRoute.js";
import notificationRoute from "./routes/NotificationRoute.js";
import reportRoute from "./routes/ReportRoute.js";
import aiRoute from "./routes/AiRoute.js";

const PORT = process.env.PORT || 5000;
const CLIENT_URL =
  process.env.CLIENT_URL || process.env.FRONTEND_URL || "http://localhost:3000";

app.use(express.json({ limit: "20mb" }));
app.use(express.urlencoded({ limit: "20mb", extended: true }));
app.use(cookieParser());

// Cors configuration
app.use(
  cors({
    origin: CLIENT_URL,
    credentials: true,
  })
);

// Route mặc định / health check
app.get("/", (req, res) => {
  res.json({ status: "ok", service: "ReUseHub API" });
});

// Routes
app.use("/api/auth", authRoute);
app.use("/api/user", userRoute);
app.use("/api/post", postRoute);
app.use("/api/message", messageRoute);
app.use("/api/transaction", transactionRoute);
app.use("/api/admin", adminRoute);
app.use("/api/stats", statsRoute);
app.use("/api/exchange", exchangeRoute);
app.use("/api/notifications", notificationRoute);
app.use("/api/reports", reportRoute);
app.use("/api/ai", aiRoute);

// 404 cho API không tồn tại
app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

// Centralized error handler
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error("Unhandled error:", err);
  const status = err.status || err.statusCode || 500;
  res.status(status).json({
    message: err.message || "Internal server error",
  });
});

const start = async () => {
  await connectDB(); // Thoát tiến trình kèm cảnh báo rõ ràng nếu không nối được MongoDB
  server.listen(PORT, () => {
    console.log(`ReUseHub server is running on http://localhost:${PORT}`);
  });
};

start();
