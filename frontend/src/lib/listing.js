// Nhãn hiển thị dùng chung cho ReUseHub listing (GIVE / SWAP / SELL).
// Giữ ở 1 nơi để card, detail, form và dashboard dùng thống nhất.

export const LISTING_TYPES = [
  { value: "GIVE", label: "Tặng miễn phí" },
  { value: "SWAP", label: "Trao đổi" },
  { value: "SELL", label: "Bán" },
];

export const listingTypeLabel = (type) =>
  LISTING_TYPES.find((t) => t.value === type)?.label || "Bán";

// Chuẩn ReUseHub + giá trị legacy ("new"/"used") còn trong dữ liệu cũ
export const CONDITIONS = [
  { value: "NEW", label: "Mới" },
  { value: "LIKE_NEW", label: "Như mới" },
  { value: "GOOD", label: "Tốt" },
  { value: "FAIR", label: "Khá" },
  { value: "NEEDS_REPAIR", label: "Cần sửa chữa" },
];

export const conditionLabel = (condition) => {
  if (condition === "new") return "Mới";
  if (condition === "used") return "Đã qua sử dụng";
  return CONDITIONS.find((c) => c.value === condition)?.label || condition || "";
};

export const POST_STATUSES = [
  { value: "AVAILABLE", label: "Đang có sẵn" },
  { value: "RESERVED", label: "Đã đặt trước" },
  { value: "COMPLETED", label: "Đã hoàn tất" },
  { value: "HIDDEN", label: "Đã ẩn" },
  { value: "REJECTED", label: "Bị từ chối" },
];

export const statusLabel = (status) => {
  if (status === "active") return "Đang có sẵn";
  if (status === "archived") return "Đã hoàn tất";
  if (status === "deleted") return "Đã ẩn";
  return POST_STATUSES.find((s) => s.value === status)?.label || status || "";
};

// Giá hiển thị theo loại tin: GIVE luôn miễn phí
export const priceLabel = (post) => {
  if (post.listingType === "GIVE") return "Miễn phí";
  if (!post.price) return post.listingType === "SWAP" ? "Trao đổi" : "Liên hệ";
  return `${Number(post.price).toLocaleString()} VND`;
};
