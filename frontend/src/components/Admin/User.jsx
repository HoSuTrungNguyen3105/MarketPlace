import React, { useCallback, useEffect, useState } from "react";
import { axiosInstance } from "../../lib/axios";
import { EmptyState, ErrorState, LoadingState } from "../Dashboard/widgets";
import toast from "react-hot-toast";

// Quản lý người dùng cho admin: gộp danh sách buyer + seller từ
// /api/admin/users và /api/admin/sellers, khoá/mở khoá qua
// PUT /api/admin/users/:userId/block
const User = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const [buyers, sellers] = await Promise.all([
        axiosInstance.get("/admin/users"),
        axiosInstance.get("/admin/sellers"),
      ]);
      setUsers([...(buyers.data || []), ...(sellers.data || [])]);
      setError(null);
    } catch (err) {
      setError(err.response?.data?.message || "Không tải được người dùng.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const toggleBlock = async (userId) => {
    try {
      const res = await axiosInstance.put(`/admin/users/${userId}/block`);
      toast.success(res.data.message);
      fetchUsers();
    } catch (err) {
      toast.error(err.response?.data?.message || "Thao tác thất bại.");
    }
  };

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} />;

  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-800 mb-4">
        Quản lý người dùng
      </h2>
      {users.length === 0 ? (
        <EmptyState message="Chưa có người dùng nào." />
      ) : (
        <div className="overflow-x-auto bg-white border border-gray-200 rounded-lg shadow-sm">
          <table className="w-full text-sm min-w-[640px]">
            <thead>
              <tr className="text-left text-gray-500 border-b">
                <th className="p-3">Tên đăng nhập</th>
                <th className="p-3">Email</th>
                <th className="p-3">Vai trò</th>
                <th className="p-3">Trạng thái</th>
                <th className="p-3">Ngày tham gia</th>
                <th className="p-3">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u._id} className="border-b last:border-0">
                  <td className="p-3 font-medium text-gray-800">{u.username}</td>
                  <td className="p-3">{u.email}</td>
                  <td className="p-3">{u.role}</td>
                  <td className="p-3">
                    {u.isBlocked ? "Đã khoá" : "Hoạt động"}
                  </td>
                  <td className="p-3">
                    {u.createdAt
                      ? new Date(u.createdAt).toLocaleDateString("vi-VN")
                      : "—"}
                  </td>
                  <td className="p-3">
                    <button
                      className="text-xs px-2 py-1 rounded border border-gray-300 text-gray-700 hover:bg-gray-100"
                      onClick={() => toggleBlock(u._id)}
                    >
                      {u.isBlocked ? "Mở khoá" : "Khoá"}
                    </button>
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

export default User;
