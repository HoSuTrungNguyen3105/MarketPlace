import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { axiosInstance } from "../../lib/axios";
import { EmptyState, ErrorState, LoadingState } from "../Dashboard/widgets";
import toast from "react-hot-toast";

const STATUS_LABELS = {
  pending: "Đang chờ xử lý",
  reviewed: "Đã xem xét",
  dismissed: "Đã bỏ qua",
};

// Quản lý báo cáo vi phạm — dữ liệu thật từ /api/reports (Phase 5).
// Admin là người quyết định cuối cùng: đánh dấu đã xem xét / bỏ qua,
// và xử lý bài đăng ở trang Quản lý Bài đăng.
const Reports = () => {
  const [reports, setReports] = useState([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchReports = useCallback(async () => {
    setLoading(true);
    try {
      const params = { limit: 50 };
      if (statusFilter) params.status = statusFilter;
      const res = await axiosInstance.get("/reports", { params });
      setReports(res.data.data || []);
      setError(null);
    } catch (err) {
      setError(err.response?.data?.message || "Không tải được báo cáo.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const setStatus = async (id, status) => {
    try {
      await axiosInstance.patch(`/reports/${id}/status`, { status });
      toast.success("Đã cập nhật trạng thái báo cáo.");
      fetchReports();
    } catch (err) {
      toast.error(err.response?.data?.message || "Thao tác thất bại.");
    }
  };

  const btn =
    "text-xs px-2 py-1 rounded border border-gray-300 text-gray-700 hover:bg-gray-100";

  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-800 mb-4">
        Quản lý báo cáo
      </h2>
      <div className="mb-4">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="border border-gray-300 rounded px-3 py-2 text-sm bg-white text-gray-700"
        >
          <option value="">Tất cả trạng thái</option>
          <option value="pending">Đang chờ xử lý</option>
          <option value="reviewed">Đã xem xét</option>
          <option value="dismissed">Đã bỏ qua</option>
        </select>
      </div>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} />
      ) : reports.length === 0 ? (
        <EmptyState message="Chưa có báo cáo nào." />
      ) : (
        <div className="overflow-x-auto bg-white border border-gray-200 rounded-lg shadow-sm">
          <table className="w-full text-sm min-w-[720px]">
            <thead>
              <tr className="text-left text-gray-500 border-b">
                <th className="p-3">Đối tượng</th>
                <th className="p-3">Người báo cáo</th>
                <th className="p-3">Lý do</th>
                <th className="p-3">Trạng thái</th>
                <th className="p-3">Ngày</th>
                <th className="p-3">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {reports.map((r) => (
                <tr key={r._id} className="border-b last:border-0">
                  <td className="p-3">
                    {r.postId ? (
                      <Link
                        to={`/post/${r.postId._id}`}
                        className="font-medium text-gray-800 hover:underline"
                      >
                        {r.postId.title || "Bài đăng"}
                      </Link>
                    ) : (
                      <span>{r.reportedUserId?.username || "Người dùng"}</span>
                    )}
                    {r.details && (
                      <div className="text-xs text-gray-400">{r.details}</div>
                    )}
                  </td>
                  <td className="p-3">{r.reporterId?.username || "—"}</td>
                  <td className="p-3">{r.reason}</td>
                  <td className="p-3">{STATUS_LABELS[r.status] || r.status}</td>
                  <td className="p-3">
                    {new Date(r.createdAt).toLocaleDateString("vi-VN")}
                  </td>
                  <td className="p-3">
                    <div className="flex flex-wrap gap-1">
                      <button className={btn} onClick={() => setStatus(r._id, "reviewed")}>
                        Đã xem xét
                      </button>
                      <button className={btn} onClick={() => setStatus(r._id, "dismissed")}>
                        Bỏ qua
                      </button>
                      <Link className={btn} to="/admin/posts">
                        Xử lý bài đăng
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default Reports;
