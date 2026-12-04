import mongoose from "mongoose";
import PostModel from "../models/postModel.js";
import {
  AI_TEXT_MODEL,
  AI_VISION_MODEL,
  aiNotConfigured,
  extractJson,
  groqChat,
  isAiConfigured,
} from "../lib/groq.js";

const LISTING_TYPES = ["GIVE", "SWAP", "SELL"];
const CONDITIONS = ["NEW", "LIKE_NEW", "GOOD", "FAIR", "NEEDS_REPAIR"];

// POST /api/ai/describe — AI gợi ý mô tả (và nhận diện ảnh nếu có).
// Nguyên tắc: chỉ dùng thông tin user cung cấp/ảnh thật, KHÔNG bịa thông số,
// thương hiệu hay giá. Kết quả là GỢI Ý — user xác nhận mới dùng (ở frontend).
export const describe = async (req, res) => {
  if (!isAiConfigured()) return aiNotConfigured(res);
  try {
    const { title, categoryName, condition, listingType, keywords, image } =
      req.body;

    const hasImage = typeof image === "string" && image.startsWith("data:image");
    if (!hasImage && !title) {
      return res.status(400).json({
        message: "Cần ít nhất tiêu đề (hoặc ảnh sản phẩm) để AI gợi ý.",
      });
    }

    const facts = [
      title ? `Tiêu đề người dùng nhập: ${title}` : null,
      categoryName ? `Danh mục: ${categoryName}` : null,
      condition ? `Tình trạng người dùng khai: ${condition}` : null,
      listingType ? `Hình thức: ${listingType}` : null,
      keywords?.length ? `Từ khoá: ${keywords.join(", ")}` : null,
    ]
      .filter(Boolean)
      .join("\n");

    const instruction = `Bạn là trợ lý đăng tin cho sàn tái sử dụng ReUseHub.
Nhiệm vụ: gợi ý nội dung đăng tin dựa CHỈ trên thông tin/ảnh được cung cấp.
TUYỆT ĐỐI không bịa thêm thương hiệu, model, thông số kỹ thuật, giá tiền hay tình trạng không có trong dữ kiện.
Trả về DUY NHẤT một JSON object với các field:
{"title": string, "categoryName": string, "condition": one of ${JSON.stringify(CONDITION)}, "keywords": string[], "description": string}
- description: 2-4 câu tiếng Việt, trung thực, chỉ mô tả những gì đã biết; nếu thiếu thông tin thì viết chung chung, không suy đoán.
- condition: chọn theo thang trên; nếu không chắc, dùng "GOOD".`;

    let content;
    if (hasImage) {
      content = await groqChat({
        model: AI_VISION_MODEL,
        json: true,
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: `${instruction}\n\nDữ kiện người dùng cung cấp:\n${facts || "(không có — hãy dựa vào ảnh)"}` },
              { type: "image_url", image_url: { url: image } },
            ],
          },
        ],
      });
    } else {
      content = await groqChat({
        model: AI_TEXT_MODEL,
        json: true,
        messages: [
          { role: "system", content: instruction },
          { role: "user", content: `Dữ kiện:\n${facts}` },
        ],
      });
    }

    const suggestion = extractJson(content);
    if (!suggestion) {
      return res
        .status(502)
        .json({ message: "AI trả về định dạng không hợp lệ. Vui lòng thử lại." });
    }
    // Lọc lại các field cho an toàn trước khi trả về frontend
    const safe = {
      title: typeof suggestion.title === "string" ? suggestion.title : title || "",
      categoryName:
        typeof suggestion.categoryName === "string" ? suggestion.categoryName : categoryName || "",
      condition: CONDITIONS.includes(suggestion.condition)
        ? suggestion.condition
        : condition || "GOOD",
      keywords: Array.isArray(suggestion.keywords)
        ? suggestion.keywords.filter((k) => typeof k === "string").slice(0, 10)
        : [],
      description:
        typeof suggestion.description === "string" ? suggestion.description : "",
    };
    res.json({ status: "Success", suggestion: safe });
  } catch (error) {
    console.error("Error in ai/describe:", error);
    res.status(502).json({ message: `AI lỗi: ${error.message}` });
  }
};

// POST /api/ai/search-parse — chuyển câu tìm kiếm tự nhiên thành bộ lọc.
// Backend vẫn là nơi query thật; endpoint này chỉ trích xuất filters có kiểm chứng.
export const searchParse = async (req, res) => {
  if (!isAiConfigured()) return aiNotConfigured(res);
  try {
    const { query } = req.body;
    if (!query || typeof query !== "string") {
      return res.status(400).json({ message: "Thiếu query." });
    }
    const content = await groqChat({
      model: AI_TEXT_MODEL,
      json: true,
      messages: [
        {
          role: "system",
          content: `Bạn trích xuất bộ lọc tìm kiếm đồ cũ từ câu tiếng Việt của người dùng.
Trả về DUY NHẤT JSON: {"q": string, "listingType": "GIVE"|"SWAP"|"SELL"|null, "condition": ${JSON.stringify(CONDITION)}|null, "location": string|null, "category": number|null, "sort": "newest"|"price_asc"|"price_desc"|null}
- q: từ khoá sản phẩm cốt lõi (bỏ các từ về giá/địa điểm/hình thức).
- category: số 1..10 theo danh mục [1 Điện tử, 2 Quần áo, 3 Thực phẩm, 4 Sách vở, 5 Đồ gia dụng, 6 Nội thất, 7 Xe cộ, 8 Đồ chơi & Mẹ bé, 9 Thể thao, 10 Khác], không chắc thì null.
- location: tên khu vực/thành phố nếu có, không có thì null.
- "giá rẻ" -> sort "price_asc"; "miễn phí"/"tặng" -> listingType "GIVE"; "đổi" -> "SWAP".`,
        },
        { role: "user", content: query },
      ],
    });
    const parsed = extractJson(content);
    if (!parsed) {
      return res
        .status(502)
        .json({ message: "AI trả về định dạng không hợp lệ. Vui lòng thử lại." });
    }
    // Kiểm chứng chặt trước khi trả về — frontend dùng filters này gọi API list thật
    const filters = {};
    if (typeof parsed.q === "string" && parsed.q.trim()) filters.q = parsed.q.trim();
    else filters.q = query;
    if (LISTING_TYPES.includes(parsed.listingType)) filters.listingType = parsed.listingType;
    if (CONDITIONS.includes(parsed.condition)) filters.condition = parsed.condition;
    if (typeof parsed.location === "string" && parsed.location.trim()) {
      filters.location = parsed.location.trim();
    }
    if (Number.isInteger(parsed.category) && parsed.category >= 1 && parsed.category <= 20) {
      filters.category = parsed.category;
    }
    if (["newest", "price_asc", "price_desc"].includes(parsed.sort)) {
      filters.sort = parsed.sort;
    }
    res.json({ status: "Success", filters });
  } catch (error) {
    console.error("Error in ai/search-parse:", error);
    res.status(502).json({ message: `AI lỗi: ${error.message}` });
  }
};

// GET /api/ai/matches/:postId — gợi ý món đồ phù hợp để trao đổi.
// Đây là matching theo LUẬT (category/địa điểm/tình trạng/loại tin), không dùng
// LLM và không cần API key — trả kèm lý do minh bạch cho từng gợi ý.
export const matches = async (req, res) => {
  try {
    const { postId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(postId)) {
      return res.status(400).json({ message: "postId không hợp lệ." });
    }
    const post = await PostModel.findById(postId);
    if (!post) {
      return res.status(404).json({ message: "Bài đăng không tồn tại." });
    }

    const candidates = await PostModel.find({
      _id: { $ne: post._id },
      userId: { $ne: post.userId },
      status: { $in: ["AVAILABLE", "active"] },
      isAvailable: true,
      listingType: { $in: ["SWAP", "GIVE"] },
    })
      .populate("userId", "username")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    const conditionRank = { NEW: 5, new: 5, LIKE_NEW: 4, GOOD: 3, used: 3, FAIR: 2, NEEDS_REPAIR: 1 };
    const myRank = conditionRank[post.condition] || 3;
    const myLocation = (post.location || "").toLowerCase();

    const scored = candidates
      .map((c) => {
        let score = 0;
        const reasons = [];
        if (c.category === post.category) {
          score += 40;
          reasons.push("Cùng danh mục");
        }
        if (
          myLocation &&
          c.location &&
          (c.location.toLowerCase().includes(myLocation) ||
            myLocation.includes(c.location.toLowerCase()))
        ) {
          score += 30;
          reasons.push("Cùng khu vực");
        }
        const rankDiff = Math.abs((conditionRank[c.condition] || 3) - myRank);
        if (rankDiff === 0) {
          score += 20;
          reasons.push("Tình trạng tương đương");
        } else if (rankDiff === 1) {
          score += 10;
          reasons.push("Tình trạng gần tương đương");
        }
        if (c.listingType === "SWAP") {
          score += 10;
          reasons.push("Đang muốn trao đổi");
        } else {
          reasons.push("Đang tặng miễn phí");
        }
        return { post: c, score, reasons };
      })
      .filter((m) => m.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);

    res.json({ status: "Success", data: scored });
  } catch (error) {
    console.error("Error in ai/matches:", error);
    res.status(500).json({ message: "Lỗi hệ thống." });
  }
};

// Từ khoá đáng ngờ cho moderation assist (chỉ là cờ hỗ trợ, admin quyết cuối)
// Bỏ dấu tiếng Việt để khớp cả nội dung gõ có dấu lẫn không dấu
const normalizeVi = (str) =>
  (str || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d");

const SUSPICIOUS_KEYWORDS = [
  "chuyển khoản trước",
  "đặt cọc trước",
  "việc nhẹ lương cao",
  "không cần kinh nghiệm",
  "kiếm tiền tại nhà",
  "đầu tư sinh lời",
  "nạp thẻ",
  "trúng thưởng",
  "click vào link",
  "liên hệ telegram",
  "zalo lạ",
];

// POST /api/ai/moderate {postId} — admin quét 1 bài đăng.
// Kết hợp cờ từ khoá (luôn chạy) + đánh giá AI (nếu đã cấu hình key).
// Chỉ gắn cờ vào post.aiModeration, KHÔNG tự ẩn/từ chối bài.
export const moderate = async (req, res) => {
  try {
    const { postId } = req.body;
    if (!postId || !mongoose.Types.ObjectId.isValid(postId)) {
      return res.status(400).json({ message: "postId không hợp lệ." });
    }
    const post = await PostModel.findById(postId);
    if (!post) {
      return res.status(404).json({ message: "Bài đăng không tồn tại." });
    }

    const text = normalizeVi(`${post.title} ${post.description || ""}`);
    const reasons = [];
    for (const kw of SUSPICIOUS_KEYWORDS) {
      if (text.includes(normalizeVi(kw))) {
        reasons.push(`Chứa cụm từ đáng ngờ: "${kw}"`);
      }
    }
    let risk = reasons.length > 0 ? "medium" : "low";
    let aiChecked = false;

    if (isAiConfigured()) {
      try {
        const content = await groqChat({
          model: AI_TEXT_MODEL,
          json: true,
          messages: [
            {
              role: "system",
              content: `Bạn là trợ lý kiểm duyệt cho sàn đồ cũ. Đánh giá nguy cơ lừa đảo/vi phạm của bài đăng.
Trả về DUY NHẤT JSON: {"risk": "low"|"medium"|"high", "reasons": string[]}
Chỉ nêu lý do cụ thể thấy trong nội dung, không suy đoán quá mức.`,
            },
            {
              role: "user",
              content: `Tiêu đề: ${post.title}\nMô tả: ${post.description || ""}\nGiá: ${post.price}\nHình thức: ${post.listingType}`,
            },
          ],
        });
        const parsed = extractJson(content);
        if (parsed && ["low", "medium", "high"].includes(parsed.risk)) {
          aiChecked = true;
          const order = { low: 0, medium: 1, high: 2 };
          if (order[parsed.risk] > order[risk]) risk = parsed.risk;
          if (Array.isArray(parsed.reasons)) {
            reasons.push(...parsed.reasons.filter((r) => typeof r === "string"));
          }
        }
      } catch (error) {
        // AI lỗi không làm hỏng moderation theo từ khoá
        console.error("AI moderation check failed:", error.message);
      }
    }

    post.aiModeration = {
      flagged: risk !== "low" || reasons.length > 0,
      risk,
      reasons,
      checkedAt: new Date(),
    };
    await post.save();

    res.json({
      status: "Success",
      data: {
        postId: post._id,
        aiModeration: post.aiModeration,
        aiChecked,
        note: "Đây chỉ là cờ hỗ trợ kiểm duyệt — quyết định cuối cùng thuộc về admin.",
      },
    });
  } catch (error) {
    console.error("Error in ai/moderate:", error);
    res.status(500).json({ message: "Lỗi hệ thống." });
  }
};

// GET /api/ai/flags — admin xem các bài đã bị gắn cờ
export const flags = async (req, res) => {
  try {
    const posts = await PostModel.find({ "aiModeration.flagged": true })
      .select("title listingType status moderationStatus aiModeration createdAt")
      .sort({ "aiModeration.checkedAt": -1 })
      .limit(50)
      .lean();
    res.json({ status: "Success", data: posts });
  } catch (error) {
    console.error("Error in ai/flags:", error);
    res.status(500).json({ message: "Lỗi hệ thống." });
  }
};
