import React, { useCallback, useEffect, useState } from "react";
import { axiosInstance } from "../../lib/axios";
import { listingTypeLabel, priceLabel, statusLabel } from "../../lib/listing";
import { EmptyState, ErrorState, LoadingState } from "../Dashboard/widgets";
import toast from "react-hot-toast";

// Quản lý bài đăng cho admin: danh sách thật từ API + kiểm duyệt
// (duyệt / từ chối / ẩn / hiện / xoá) qua /api/admin/posts/:id/moderation
const Post = () => {
  const [posts, setPosts] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [moderationFilter, setModerationFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchPosts = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 20 };
      if (moderationFilter) params.moderationStatus = moderationFilter;
      const res = await axiosInstance.get("/post/allProducts", { params });
      setPosts(res.data.data || []);
      setPagination(res.data.pagination || null);
      setError(null);
    } catch (err) {
      setError(err.response?.data?.message || "Không tải được bài đăng.");
    } finally {
      setLoading(false);
    }
  }, [page, moderationFilter]);

  useEffect(() => {
    fetchPosts();
  }, [fetchPosts]);

  const moderate = async (postId, action) => {
    try {
      await axiosInstance.patch(`/admin/posts/${postId}/moderation`, {
        action,
      });
      toast.success("Đã cập nhật kiểm duyệt.");
      fetchPosts();
    } catch (err) {
      toast.error(err.response?.data?.message || "Thao tác thất bại.");
    }
  };

  const scanAi = async (postId) => {
    try {
      const res = await axiosInstance.post("/ai/moderate", { postId });
      const m = res.data.data.aiModeration;
      toast.success(
        `Quét AI xong: rủi ro ${m.risk}${res.data.data.aiChecked ? "" : " (chỉ theo từ khoá — AI chưa cấu hình)"}`
      );
      fetchPosts();
    } catch (err) {
      toast.error(err.response?.data?.message || "Quét AI thất bại.");
    }
  };

  const remove = async (postId) => {
    if (!window.confirm("Xoá hẳn bài đăng này?")) return;
    try {
      await axiosInstance.delete(`/admin/posts/${postId}`);
      toast.success("Đã xoá bài đăng.");
      fetchPosts();
    } catch (err) {
      toast.error(err.response?.data?.message || "Xoá thất bại.");
    }
  };

  const btn =
    "text-xs px-2 py-1 rounded border border-gray-300 text-gray-700 hover:bg-gray-100";

  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-800 mb-4">
        Quản lý bài đăng
      </h2>
      <div className="mb-4">
        <select
          value={moderationFilter}
          onChange={(e) => {
            setModerationFilter(e.target.value);
            setPage(1);
          }}
          className="border border-gray-300 rounded px-3 py-2 text-sm bg-white text-gray-700"
        >
          <option value="">Tất cả trạng thái duyệt</option>
          <option value="pending">Chờ duyệt</option>
          <option value="approved">Đã duyệt</option>
          <option value="rejected">Đã từ chối</option>
        </select>
      </div>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} />
      ) : posts.length === 0 ? (
        <EmptyState message="Chưa có bài đăng nào." />
      ) : (
        <div className="overflow-x-auto bg-white border border-gray-200 rounded-lg shadow-sm">
          <table className="w-full text-sm min-w-[720px]">
            <thead>
              <tr className="text-left text-gray-500 border-b">
                <th className="p-3">Tiêu đề</th>
                <th className="p-3">Hình thức</th>
                <th className="p-3">Giá</th>
                <th className="p-3">Trạng thái</th>
                <th className="p-3">Kiểm duyệt</th>
                <th className="p-3">Báo cáo</th>
                <th className="p-3">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {posts.map((p) => (
                <tr key={p._id} className="border-b last:border-0">
                  <td className="p-3 font-medium text-gray-800">{p.title}</td>
                  <td className="p-3">{listingTypeLabel(p.listingType)}</td>
                  <td className="p-3">{priceLabel(p)}</td>
                  <td className="p-3">{statusLabel(p.status)}</td>
                  <td className="p-3">
                    {p.moderationStatus}
                    {p.aiModeration?.flagged && (
                      <span
                        className="block text-xs text-red-500"
                        title={(p.aiModeration.reasons || []).join("; ")}
                      >
                        ⚠ AI gắn cờ: {p.aiModeration.risk}
                      </span>
                    )}
                  </td>
                  <td className="p-3">{p.reports?.length || 0}</td>
                  <td className="p-3">
                    <div className="flex flex-wrap gap-1">
                      <button className={btn} onClick={() => moderate(p._id, "approve")}>
                        Duyệt
                      </button>
                      <button className={btn} onClick={() => moderate(p._id, "reject")}>
                        Từ chối
                      </button>
                      <button className={btn} onClick={() => moderate(p._id, "hide")}>
                        Ẩn
                      </button>
                      <button className={btn} onClick={() => moderate(p._id, "unhide")}>
                        Hiện
                      </button>
                      <button className={btn} onClick={() => remove(p._id)}>
                        Xoá
                      </button>
                      <button className={btn} onClick={() => scanAi(p._id)}>
                        Quét AI
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pagination && pagination.totalPages > 1 && (
        <div className="flex justify-center gap-2 py-4">
          <button
            className="bg-gray-500 text-white py-2 px-4 rounded text-sm"
            disabled={page === 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Trang trước
          </button>
          <span className="py-2 px-2 text-sm text-gray-600">
            Trang {page}/{pagination.totalPages}
          </span>
          <button
            className="bg-blue-500 text-white py-2 px-4 rounded text-sm"
            disabled={page === pagination.totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Trang sau
          </button>
        </div>
      )}
    </div>
  );
};

export default Post;
