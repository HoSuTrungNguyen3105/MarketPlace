// Smoke test cho ReUseHub backend.
// Chạy:  npm run smoke
// Cách hoạt động: dựng MongoDB in-memory (mongodb-memory-server), seed user
// trực tiếp qua Mongoose, boot server thật (child process) rồi gọi HTTP API.
// Không cần MongoDB cài sẵn và không đụng vào database thật.
import { MongoMemoryServer } from "mongodb-memory-server";
import { spawn } from "child_process";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_DIR = path.resolve(__dirname, "..");
const PORT = 5055;
const BASE = `http://127.0.0.1:${PORT}/api`;

let passed = 0;
let failed = 0;
const check = (name, cond, extra = "") => {
  if (cond) {
    passed++;
    console.log(`  PASS  ${name}`);
  } else {
    failed++;
    console.log(`  FAIL  ${name} ${extra}`);
  }
};

const cookies = {};
const call = async (method, url, { body, cookie } = {}) => {
  const headers = { "Content-Type": "application/json" };
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(`${BASE}${url}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const setCookie = res.headers.get("set-cookie");
  if (setCookie) {
    const pair = setCookie.split(";")[0];
    const [k, v] = pair.split("=");
    cookies[k] = v;
  }
  let data = null;
  try {
    data = await res.json();
  } catch {}
  return { status: res.status, data };
};
const authCookie = () => `jwt=${cookies.jwt}`;

const waitForServer = async (child, timeoutMs = 30000) => {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (child.exitCode !== null) throw new Error(`Server exited early with code ${child.exitCode}`);
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/`);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("Server did not start in time");
};

let mongod;
let child;
try {
  console.log("[smoke] Starting in-memory MongoDB...");
  // dbPath đặt trong workspace vì /tmp (tmpfs) quá nhỏ cho mongod (cần >= 500MB trống)
  const fs = await import("fs");
  const dbPath = path.join(BACKEND_DIR, ".smoke-db");
  fs.mkdirSync(dbPath, { recursive: true });
  mongod = await MongoMemoryServer.create({ instance: { dbPath } });
  const uri = mongod.getUri();

  // Seed users trực tiếp (register API gửi email xác thực qua Gmail SMTP nên
  // không dùng để seed trong môi trường test không có mạng email).
  await mongoose.connect(uri, { dbName: "reusehub_smoke" });
  const { default: UserModel } = await import("../models/userModel.js");
  const hash = await bcrypt.hash("secret123", 10);
  const seller = await UserModel.create({
    username: "smoke_seller",
    firstname: "Smoke",
    lastname: "Seller",
    email: "seller@smoke.test",
    password: hash,
    phone: 901234567,
    role: "seller",
  });
  const buyer = await UserModel.create({
    username: "smoke_buyer",
    firstname: "Smoke",
    lastname: "Buyer",
    email: "buyer@smoke.test",
    password: hash,
    phone: 901234568,
    role: "buyer",
  });
  const admin = await UserModel.create({
    username: "smoke_admin",
    firstname: "Smoke",
    lastname: "Admin",
    email: "admin@smoke.test",
    password: hash,
    phone: 901234569,
    role: "admin",
  });
  await mongoose.disconnect();
  console.log("[smoke] Seeded users:", seller._id.toString(), buyer._id.toString());

  console.log("[smoke] Booting server...");
  child = spawn("node", ["index.js"], {
    cwd: BACKEND_DIR,
    env: {
      ...process.env,
      MONGODB_URI: uri,
      MONGODB_DATABASE: "reusehub_smoke",
      JWT_SECRET: "smoke-secret",
      JWT_KEY: "smoke-secret",
      PORT: String(PORT),
      FRONTEND_URL: "http://localhost:3000",
      CLIENT_URL: "http://localhost:3000",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stderr.on("data", (d) => process.stderr.write(`[server] ${d}`));
  await waitForServer(child);
  console.log("[smoke] Server up.\n");

  // --- Auth ---
  console.log("Auth:");
  const badLogin = await call("POST", "/auth/login", {
    body: { email: "seller@smoke.test", password: "wrong" },
  });
  check("login sai password -> 400", badLogin.status === 400, `got ${badLogin.status}`);
  const login = await call("POST", "/auth/login", {
    body: { email: "seller@smoke.test", password: "secret123" },
  });
  check("login seller -> 200 + cookie jwt", login.status === 200 && !!cookies.jwt, `got ${login.status}`);
  const sellerCookie = authCookie();
  const checkAuth = await call("GET", "/auth/check", { cookie: sellerCookie });
  check("GET /auth/check voi cookie -> 200", checkAuth.status === 200, `got ${checkAuth.status}`);
  const noAuth = await call("GET", "/stats/me");
  check("GET /stats/me chua dang nhap -> 401", noAuth.status === 401, `got ${noAuth.status}`);

  // --- Posts ---
  console.log("Posts:");
  const sellPost = await call("POST", "/post/posts", {
    cookie: sellerCookie,
    body: {
      title: "Bàn học gỗ cũ",
      description: "Bàn học còn tốt",
      category: 5,
      listingType: "SELL",
      price: 300000,
      location: "Hòa Khánh, Đà Nẵng",
      condition: "GOOD",
      images: [],
    },
  });
  check("tao post SELL -> 201", sellPost.status === 201, `got ${sellPost.status} ${JSON.stringify(sellPost.data)}`);
  const givePost = await call("POST", "/post/posts", {
    cookie: sellerCookie,
    body: {
      title: "Tặng sách giáo khoa lớp 10",
      description: "Sách cũ tặng lại",
      category: 4,
      listingType: "GIVE",
      price: 0,
      location: "Hòa Khánh, Đà Nẵng",
      condition: "FAIR",
      images: [],
    },
  });
  check("tao post GIVE gia 0 -> 201", givePost.status === 201, `got ${givePost.status} ${JSON.stringify(givePost.data)}`);
  const badGive = await call("POST", "/post/posts", {
    cookie: sellerCookie,
    body: { title: "X", description: "Y", category: 4, listingType: "GIVE", price: 100, images: [] },
  });
  check("tao post GIVE gia > 0 -> 400", badGive.status === 400, `got ${badGive.status}`);
  const listAll = await call("GET", "/post/allProducts");
  check("GET /post/allProducts -> 200, co pagination", listAll.status === 200 && listAll.data.pagination?.total >= 2, `got ${listAll.status}`);
  const listGive = await call("GET", "/post/allProducts?listingType=GIVE");
  check(
    "filter listingType=GIVE chi tra bai GIVE",
    listGive.status === 200 && listGive.data.data.length >= 1 && listGive.data.data.every((p) => p.listingType === "GIVE"),
    `got ${listGive.status}`
  );
  const search = await call("GET", `/post/allProducts?q=${encodeURIComponent("Bàn học")}`);
  check("search q='Bàn học' tim thay bai", search.status === 200 && search.data.data.some((p) => p.title.includes("Bàn học")), `got ${search.status} n=${search.data?.data?.length}`);
  const myPosts = await call("GET", `/post/user/${seller._id}`);
  check("GET /post/user/:userId -> bai cua seller", myPosts.status === 200 && myPosts.data.data.length >= 2, `got ${myPosts.status}`);

  // --- Stats ---
  console.log("Stats:");
  const myStats = await call("GET", "/stats/me", { cookie: sellerCookie });
  check("GET /stats/me -> myListings >= 2", myStats.status === 200 && myStats.data.data.myListings >= 2, `got ${myStats.status} ${JSON.stringify(myStats.data)}`);
  const sust = await call("GET", "/stats/sustainability", { cookie: sellerCookie });
  check("GET /stats/sustainability -> 200 co so lieu that", sust.status === 200 && typeof sust.data.data.totalParticipants === "number", `got ${sust.status}`);
  const adminDenied = await call("GET", "/stats/admin", { cookie: sellerCookie });
  check("GET /stats/admin bang user thuong -> 403", adminDenied.status === 403, `got ${adminDenied.status}`);
  await call("POST", "/auth/login", { body: { email: "admin@smoke.test", password: "secret123" } });
  const adminCookie = authCookie();
  const adminStats = await call("GET", "/stats/admin", { cookie: adminCookie });
  check(
    "GET /stats/admin bang admin -> totalUsers=3, totalProducts>=2",
    adminStats.status === 200 && adminStats.data.data.totalUsers === 3 && adminStats.data.data.totalProducts >= 2,
    `got ${adminStats.status} ${JSON.stringify(adminStats.data?.data)}`
  );

  // --- Admin moderation + bookmarks (Phase 3) ---
  console.log("Admin moderation & bookmarks:");
  const sellPostId = sellPost.data.post._id;
  const givePostId = givePost.data.post._id;
  const moderate = await call("PATCH", `/admin/posts/${sellPostId}/moderation`, {
    cookie: adminCookie,
    body: { action: "approve" },
  });
  check("admin approve post -> moderationStatus=approved", moderate.status === 200 && moderate.data.post.moderationStatus === "approved", `got ${moderate.status} ${JSON.stringify(moderate.data)}`);
  const moderateDenied = await call("PATCH", `/admin/posts/${sellPostId}/moderation`, {
    cookie: sellerCookie,
    body: { action: "approve" },
  });
  check("user thuong moderate -> 403", moderateDenied.status === 403, `got ${moderateDenied.status}`);

  // --- Exchange / Give requests + reviews (Phase 4) ---
  console.log("Exchange/Give requests:");
  await call("POST", "/auth/login", { body: { email: "buyer@smoke.test", password: "secret123" } });
  const buyerCookie = authCookie();
  const buyerPost = await call("POST", "/post/posts", {
    cookie: buyerCookie,
    body: { title: "Xe dap cu cua buyer", description: "Xe dap con chay tot", category: 7, listingType: "SELL", price: 500000, location: "Da Nang", condition: "GOOD", images: [] },
  });
  check("buyer tao post rieng -> 201", buyerPost.status === 201, `got ${buyerPost.status}`);
  const swapPost = await call("POST", "/post/posts", {
    cookie: sellerCookie,
    body: { title: "Doi ghe sofa lay ban an", description: "Ghe sofa muon doi", category: 6, listingType: "SWAP", price: 0, location: "Da Nang", condition: "GOOD", images: [] },
  });
  check("seller tao post SWAP -> 201", swapPost.status === 201, `got ${swapPost.status}`);

  const giveReq = await call("POST", "/exchange/requests", {
    cookie: buyerCookie,
    body: { postId: givePostId, message: "Cho em xin sach a" },
  });
  check("buyer gui GIVE request -> 201 PENDING", giveReq.status === 201 && giveReq.data.request.status === "PENDING", `got ${giveReq.status} ${JSON.stringify(giveReq.data)}`);
  const dupReq = await call("POST", "/exchange/requests", {
    cookie: buyerCookie,
    body: { postId: givePostId },
  });
  check("gui trung GIVE request -> 400", dupReq.status === 400, `got ${dupReq.status}`);
  const ownReq = await call("POST", "/exchange/requests", {
    cookie: sellerCookie,
    body: { postId: givePostId },
  });
  check("gui request cho bai cua minh -> 400", ownReq.status === 400, `got ${ownReq.status}`);
  const swapReq = await call("POST", "/exchange/requests", {
    cookie: buyerCookie,
    body: { postId: swapPost.data.post._id, offeredPostId: buyerPost.data.post._id, message: "Doi nhe" },
  });
  check("buyer gui SWAP request kem offeredPost -> 201", swapReq.status === 201 && swapReq.data.request.type === "SWAP", `got ${swapReq.status} ${JSON.stringify(swapReq.data)}`);
  const swapNoOffer = await call("POST", "/exchange/requests", {
    cookie: buyerCookie,
    body: { postId: swapPost.data.post._id },
  });
  check("SWAP thieu offeredPostId -> 400", swapNoOffer.status === 400, `got ${swapNoOffer.status}`);

  const inbox = await call("GET", "/exchange/requests?box=inbox", { cookie: sellerCookie });
  check("inbox seller co >= 2 request", inbox.status === 200 && inbox.data.requests.length >= 2, `got ${inbox.status} n=${inbox.data?.requests?.length}`);
  const giveReqId = giveReq.data.request._id;
  const accept = await call("PATCH", `/exchange/requests/${giveReqId}/status`, {
    cookie: sellerCookie,
    body: { status: "ACCEPTED" },
  });
  check("seller accept GIVE -> ACCEPTED", accept.status === 200 && accept.data.request.status === "ACCEPTED", `got ${accept.status}`);
  const givePostAfterAccept = await call("GET", `/post/${givePostId}/public`);
  check("post GIVE sau accept -> RESERVED", givePostAfterAccept.data.data.status === "RESERVED", `got ${givePostAfterAccept.data?.data?.status}`);
  const complete = await call("PATCH", `/exchange/requests/${giveReqId}/status`, {
    cookie: buyerCookie,
    body: { status: "COMPLETED" },
  });
  check("buyer complete -> COMPLETED", complete.status === 200 && complete.data.request.status === "COMPLETED", `got ${complete.status}`);
  const givePostAfterComplete = await call("GET", `/post/${givePostId}/public`);
  check("post GIVE sau complete -> COMPLETED", givePostAfterComplete.data.data.status === "COMPLETED", `got ${givePostAfterComplete.data?.data?.status}`);

  const review = await call("POST", "/exchange/reviews", {
    cookie: buyerCookie,
    body: { requestId: giveReqId, rating: 5, comment: "Nguoi tang rat tot" },
  });
  check("buyer review seller -> 201", review.status === 201, `got ${review.status} ${JSON.stringify(review.data)}`);
  const dupReview = await call("POST", "/exchange/reviews", {
    cookie: buyerCookie,
    body: { requestId: giveReqId, rating: 4 },
  });
  check("review trung -> 400", dupReview.status === 400, `got ${dupReview.status}`);
  const sellerReviews = await call("GET", `/exchange/reviews/user/${seller._id}`);
  check("GET reviews cua seller -> avg 5, total 1", sellerReviews.status === 200 && sellerReviews.data.summary.averageRating === 5 && sellerReviews.data.summary.totalReviews === 1, `got ${JSON.stringify(sellerReviews.data?.summary)}`);

  const notifs = await call("GET", "/notifications", { cookie: sellerCookie });
  check("seller co notifications tu giao dich", notifs.status === 200 && notifs.data.data.length >= 2 && notifs.data.unread >= 1, `got ${notifs.status} n=${notifs.data?.data?.length}`);

  const bm = await call("POST", "/post/bookmark", { cookie: buyerCookie, body: { postId: sellPostId } });
  check("buyer bookmark post -> 201", bm.status === 201, `got ${bm.status} ${JSON.stringify(bm.data)}`);
  const myBm = await call("GET", "/post/bookmarks", { cookie: buyerCookie });
  check("GET /post/bookmarks -> co bookmark vua them", myBm.status === 200 && myBm.data.bookmarks.some((b) => b.postId?._id === sellPostId), `got ${myBm.status}`);

  // --- Community: messages read status + reports (Phase 5) ---
  console.log("Community (messages/reports):");
  const msg = await call("POST", `/message/send/${seller._id}`, {
    cookie: buyerCookie,
    body: { text: "Chao ban, sach con khong?" },
  });
  check("buyer gui tin nhan -> 201, co conversationId", msg.status === 201 && !!msg.data.conversationId && msg.data.isRead === false, `got ${msg.status} ${JSON.stringify(msg.data)}`);
  const sidebarUsers = await call("GET", "/message/users", { cookie: sellerCookie });
  const buyerEntry = (sidebarUsers.data || []).find((u) => u._id === buyer._id.toString());
  check("sidebar seller thay unreadCount=1 tu buyer", !!buyerEntry && buyerEntry.unreadCount === 1, `got ${JSON.stringify(buyerEntry?.unreadCount)}`);
  const convo = await call("GET", `/message/${buyer._id}`, { cookie: sellerCookie });
  check("seller mo cuoc tro chuyen -> tin nhan da doc", convo.status === 200 && convo.data.every((m) => m.receiverId !== seller._id.toString() || m.isRead === true), `got ${convo.status}`);
  const sidebarAfter = await call("GET", "/message/users", { cookie: sellerCookie });
  const buyerEntryAfter = (sidebarAfter.data || []).find((u) => u._id === buyer._id.toString());
  check("sau khi doc, unreadCount=0", !!buyerEntryAfter && buyerEntryAfter.unreadCount === 0, `got ${JSON.stringify(buyerEntryAfter?.unreadCount)}`);

  const report = await call("POST", "/reports", {
    cookie: buyerCookie,
    body: { postId: sellPostId, reason: "Spam", details: "Bai dang spam" },
  });
  check("buyer bao cao bai dang -> 201", report.status === 201, `got ${report.status} ${JSON.stringify(report.data)}`);
  const dupReport = await call("POST", "/reports", {
    cookie: buyerCookie,
    body: { postId: sellPostId, reason: "Spam" },
  });
  check("bao cao trung -> 400", dupReport.status === 400, `got ${dupReport.status}`);
  const reportList = await call("GET", "/reports", { cookie: adminCookie });
  check("admin xem danh sach bao cao -> co bao cao vua tao", reportList.status === 200 && reportList.data.data.some((r) => r._id === report.data.report._id), `got ${reportList.status}`);
  const reportDenied = await call("GET", "/reports", { cookie: buyerCookie });
  check("user thuong xem bao cao -> 403", reportDenied.status === 403, `got ${reportDenied.status}`);
  const reportUpdate = await call("PATCH", `/reports/${report.data.report._id}/status`, {
    cookie: adminCookie,
    body: { status: "reviewed" },
  });
  check("admin xu ly bao cao -> reviewed", reportUpdate.status === 200 && reportUpdate.data.data.status === "reviewed", `got ${reportUpdate.status}`);

  // --- AI (Phase 6): server test KHONG co GROQ_API_KEY ---
  console.log("AI:");
  const aiDescribe = await call("POST", "/ai/describe", {
    cookie: sellerCookie,
    body: { title: "Ban hoc" },
  });
  check("POST /ai/describe chua cau hinh -> 503 AI_NOT_CONFIGURED", aiDescribe.status === 503 && aiDescribe.data.code === "AI_NOT_CONFIGURED", `got ${aiDescribe.status} ${JSON.stringify(aiDescribe.data)}`);
  const aiParse = await call("POST", "/ai/search-parse", {
    cookie: sellerCookie,
    body: { query: "tim ban hoc gia re" },
  });
  check("POST /ai/search-parse chua cau hinh -> 503", aiParse.status === 503, `got ${aiParse.status}`);
  const aiMatches = await call("GET", `/ai/matches/${swapPost.data.post._id}`, { cookie: buyerCookie });
  check("GET /ai/matches -> 200, tra mang goi y (khong can key)", aiMatches.status === 200 && Array.isArray(aiMatches.data.data), `got ${aiMatches.status}`);
  const scamPost = await call("POST", "/post/posts", {
    cookie: buyerCookie,
    body: { title: "Viec nhe luong cao, chuyen khoan truoc de nhan viec", description: "Lien he ngay", category: 10, listingType: "SELL", price: 1000, location: "Online", condition: "NEW", images: [] },
  });
  const mod = await call("POST", "/ai/moderate", { cookie: adminCookie, body: { postId: scamPost.data.post._id } });
  check("admin moderate bai dang ngo -> flagged, risk medium, aiChecked=false", mod.status === 200 && mod.data.data.aiModeration.flagged === true && mod.data.data.aiChecked === false, `got ${mod.status} ${JSON.stringify(mod.data?.data)}`);
  const modDenied = await call("POST", "/ai/moderate", { cookie: sellerCookie, body: { postId: scamPost.data.post._id } });
  check("user thuong moderate -> 403", modDenied.status === 403, `got ${modDenied.status}`);
  const flags = await call("GET", "/ai/flags", { cookie: adminCookie });
  check("GET /ai/flags -> co bai vua gan co", flags.status === 200 && flags.data.data.some((p) => p._id === scamPost.data.post._id), `got ${flags.status}`);

  console.log(`\n[smoke] DONE: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exitCode = 1;
} catch (error) {
  console.error("[smoke] ERROR:", error);
  process.exitCode = 1;
} finally {
  if (child) child.kill("SIGTERM");
  if (mongod) await mongod.stop();
  try {
    const fs = await import("fs");
    fs.rmSync(path.join(BACKEND_DIR, ".smoke-db"), { recursive: true, force: true });
  } catch {}
  process.exit(process.exitCode || 0);
}
