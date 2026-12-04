import mongoose from "mongoose";

// Kết nối MongoDB cho ReUseHub bằng Mongoose.
// - MONGODB_URI: connection string (không hardcode credentials trong code).
// - MONGODB_DATABASE: tên database, truyền qua option dbName của Mongoose
//   nên áp dụng được kể cả khi URI đã có hoặc chưa có sẵn tên db.
export const connectDB = async () => {
  // MONGODB_URI là tên chuẩn; MONGO_URL là tên legacy trong .env cũ — vẫn hỗ trợ để không phá cấu hình hiện tại.
  const uri = process.env.MONGODB_URI || process.env.MONGO_URL;
  if (!uri) {
    console.error(
      "[DB] MONGODB_URI chưa được cấu hình. Hãy tạo Backend/.env từ Backend/.env.example " +
        "và điền MONGODB_URI (ví dụ mongodb://127.0.0.1:27017) + MONGODB_DATABASE. Server sẽ dừng."
    );
    process.exit(1);
  }
  try {
    const conn = await mongoose.connect(uri, {
      dbName: process.env.MONGODB_DATABASE || undefined,
      serverSelectionTimeoutMS: 10000,
    });
    console.log(
      `[DB] MongoDB connected: ${conn.connection.host}/${conn.connection.name}`
    );
    return conn;
  } catch (error) {
    console.error(
      `[DB] Không kết nối được MongoDB (${uri.replace(/\/\/[^@]*@/, "//***@")}): ${error.message}`
    );
    console.error(
      "[DB] Kiểm tra lại MONGODB_URI/MONGODB_DATABASE và chắc chắn MongoDB đang chạy. Server sẽ dừng."
    );
    process.exit(1);
  }
};

mongoose.connection.on("disconnected", () => {
  console.warn("[DB] MongoDB disconnected");
});

export default mongoose;
