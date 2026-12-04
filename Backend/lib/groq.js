// Client Groq tối giản cho các tính năng AI của ReUseHub (Phase 6).
// - Key đọc từ env GROQ_API_KEY. Thiếu key -> isAiConfigured() = false và các
//   endpoint AI trả 503 "chưa cấu hình" thay vì giả lập kết quả.
// - Dùng fetch có sẵn của Node (>=18), không thêm dependency.
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

export const AI_TEXT_MODEL =
  process.env.GROQ_TEXT_MODEL || "openai/gpt-oss-120b";
export const AI_VISION_MODEL =
  process.env.GROQ_VISION_MODEL || "qwen/qwen3.8-27b";

export const isAiConfigured = () => Boolean(process.env.GROQ_API_KEY);

export const aiNotConfigured = (res) =>
  res.status(503).json({
    message:
      "Tính năng AI chưa được cấu hình: server thiếu GROQ_API_KEY trong Backend/.env.",
    code: "AI_NOT_CONFIGURED",
  });

// Gọi chat completions; trả về nội dung text của message đầu tiên.
// Ném Error với message rõ ràng nếu Groq trả lỗi.
export const groqChat = async ({ model = AI_TEXT_MODEL, messages, json = false, temperature = 0.3 }) => {
  if (!isAiConfigured()) {
    throw new Error("AI_NOT_CONFIGURED");
  }
  const response = await fetch(GROQ_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model,
      messages,
      temperature,
      ...(json ? { response_format: { type: "json_object" } } : {}),
    }),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Groq API error ${response.status}: ${detail.slice(0, 300)}`);
  }
  const data = await response.json();
  return data.choices?.[0]?.message?.content || "";
};

// Trích xuất object JSON đầu tiên từ text model trả về (phòng khi model bọc markdown)
export const extractJson = (text) => {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {}
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
};
