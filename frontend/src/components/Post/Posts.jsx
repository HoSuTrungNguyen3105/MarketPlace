import React, { useEffect, useState } from "react";
import { usePostStore, CATEGORIES } from "../../store/userPostStore";
import { useAuthStore } from "../../store/useAuthStore";
import Post from "./Post";
import Loader from "../Another/Loader";
import { CONDITIONS, LISTING_TYPES } from "../../lib/listing";
import { axiosInstance } from "../../lib/axios";
import toast from "react-hot-toast";

const POSTS_PER_PAGE = 12;

// Trang Explore: danh sách bài đăng lấy từ API thật, lọc/phân trang ở server.
const Posts = () => {
  const { posts, isLoading, fetchPosts, pagination } = usePostStore();
  const { authUser } = useAuthStore();
  const currentUserId = authUser?._id;

  const [currentPage, setCurrentPage] = useState(1);
  const [filters, setFilters] = useState({
    listingType: "",
    condition: "",
    category: "",
    sort: "newest",
    q: "",
  });
  const [nlQuery, setNlQuery] = useState("");
  const [nlLoading, setNlLoading] = useState(false);

  // Tìm bằng ngôn ngữ tự nhiên: AI chuyển câu thành bộ lọc, backend vẫn query thật.
  const handleNaturalSearch = async () => {
    if (!nlQuery.trim()) return;
    setNlLoading(true);
    try {
      const res = await axiosInstance.post("/ai/search-parse", {
        query: nlQuery,
      });
      const f = res.data.filters || {};
      setFilters({
        listingType: f.listingType || "",
        condition: f.condition || "",
        category: f.category ? String(f.category) : "",
        sort: f.sort || "newest",
        q: f.q || nlQuery,
      });
      setCurrentPage(1);
      toast.success("Đã áp dụng bộ lọc từ câu tìm kiếm của bạn.");
    } catch (err) {
      toast.error(err.response?.data?.message || "Tìm kiếm AI thất bại.");
    } finally {
      setNlLoading(false);
    }
  };

  useEffect(() => {
    const params = { page: currentPage, limit: POSTS_PER_PAGE };
    for (const [key, value] of Object.entries(filters)) {
      if (value !== "") params[key] = value;
    }
    fetchPosts(params);
  }, [fetchPosts, currentPage, filters]);

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
    setCurrentPage(1);
  };

  const totalPages = pagination?.totalPages || 1;
  const pageNumbers = Array.from({ length: totalPages }, (_, i) => i + 1);

  const selectClass =
    "border border-gray-300 rounded px-3 py-2 text-sm bg-white text-gray-700";

  return (
    <div className="Posts">
      {/* Tìm kiếm ngôn ngữ tự nhiên (AI parse -> bộ lọc -> API thật) */}
      <div className="flex flex-wrap gap-2 mb-3">
        <input
          type="text"
          value={nlQuery}
          onChange={(e) => setNlQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleNaturalSearch()}
          placeholder='Thử: "tìm bàn học nhỏ giá rẻ gần Hòa Khánh"'
          className="flex-1 min-w-[240px] border border-gray-300 rounded px-3 py-2 text-sm"
        />
        <button
          onClick={handleNaturalSearch}
          disabled={nlLoading}
          className="text-white px-4 py-2 rounded text-sm"
          style={{ backgroundColor: "#007bff" }}
        >
          {nlLoading ? "Đang phân tích..." : "✨ Tìm bằng AI"}
        </button>
        {filters.q && (
          <span className="text-sm text-gray-500 py-2">
            Từ khoá: “{filters.q}”
          </span>
        )}
      </div>

      {/* Thanh lọc — dùng API thật ở server */}
      <div className="flex flex-wrap gap-3 mb-5">
        <select
          name="listingType"
          value={filters.listingType}
          onChange={handleFilterChange}
          className={selectClass}
        >
          <option value="">Tất cả hình thức</option>
          {LISTING_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
        <select
          name="condition"
          value={filters.condition}
          onChange={handleFilterChange}
          className={selectClass}
        >
          <option value="">Mọi tình trạng</option>
          {CONDITIONS.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
        <select
          name="category"
          value={filters.category}
          onChange={handleFilterChange}
          className={selectClass}
        >
          <option value="">Mọi danh mục</option>
          {CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          name="sort"
          value={filters.sort}
          onChange={handleFilterChange}
          className={selectClass}
        >
          <option value="newest">Mới nhất</option>
          <option value="oldest">Cũ nhất</option>
          <option value="price_asc">Giá thấp → cao</option>
          <option value="price_desc">Giá cao → thấp</option>
          <option value="most_viewed">Xem nhiều nhất</option>
        </select>
      </div>

      {isLoading && <Loader />}
      <div className="posts-container grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {posts.map((item) => (
          <Post
            key={item._id}
            data={item}
            currentUserId={currentUserId}
            authUserId={authUser?._id}
          />
        ))}
        {posts.length === 0 && !isLoading && (
          <p>Chưa có bài đăng nào phù hợp. Hãy thử thay đổi bộ lọc.</p>
        )}
      </div>
      {/* Pagination Container */}
      {totalPages > 1 && (
        <div className="pagination-container fixed bottom-0 left-0 w-full bg-white py-4 shadow-md z-50">
          <div className="pagination flex justify-center">
            <button
              className="bg-gray-500 text-white py-2 px-4 mx-2 rounded"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((prev) => prev - 1)}
            >
              Trang trước
            </button>
            {pageNumbers.map((number) => (
              <button
                key={number}
                className={`py-2 px-4 mx-1 rounded ${
                  currentPage === number
                    ? "bg-blue-600 text-white"
                    : "bg-gray-300"
                }`}
                onClick={() => setCurrentPage(number)}
              >
                {number}
              </button>
            ))}
            <button
              className="bg-blue-500 text-white py-2 px-4 mx-2 rounded"
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage((prev) => prev + 1)}
            >
              Trang sau
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Posts;
