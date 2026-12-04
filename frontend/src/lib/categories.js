// Danh mục ReUseHub (dữ liệu tham chiếu tĩnh): backend validate category
// là số 1..20 và hiện chưa có API danh mục, nên frontend giữ danh sách tên
// tương ứng. Tách ra module không-phụ-thuộc để các trang nhẹ (Dashboard)
// import mà không kéo theo store/toast/socket.
export const CATEGORIES = [
  { id: 1, name: "Điện tử" },
  { id: 2, name: "Quần áo" },
  { id: 3, name: "Thực phẩm" },
  { id: 4, name: "Sách vở" },
  { id: 5, name: "Đồ gia dụng" },
  { id: 6, name: "Nội thất" },
  { id: 7, name: "Xe cộ" },
  { id: 8, name: "Đồ chơi & Mẹ bé" },
  { id: 9, name: "Thể thao & Dã ngoại" },
  { id: 10, name: "Khác" },
];
