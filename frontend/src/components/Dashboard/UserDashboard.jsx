import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { axiosInstance } from "../../lib/axios";
import { useAuthStore } from "../../store/useAuthStore";
import { listingTypeLabel, priceLabel, statusLabel } from "../../lib/listing";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PRIMARY,
  Section,
  StatCard,
} from "./widgets";

// User Dashboard — số liệu thật từ GET /api/stats/me + bài đăng/wishlist của user
const UserDashboard = () => {
  const { authUser } = useAuthStore();
  const [stats, setStats] = useState(null);
  const [listings, setListings] = useState([]);
  const [wishlist, setWishlist] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!authUser?._id) return;
    Promise.all([
      axiosInstance.get("/stats/me"),
      axiosInstance.get(`/post/user/${authUser._id}`, {
        params: { limit: 10 },
      }),
      axiosInstance.get("/post/bookmarks"),
    ])
      .then(([statsRes, listingsRes, wishlistRes]) => {
        setStats(statsRes.data.data);
        setListings(listingsRes.data.data || []);
        setWishlist(wishlistRes.data.bookmarks || []);
      })
      .catch((err) =>
        setError(err.response?.data?.message || "Không tải được dữ liệu.")
      );
  }, [authUser?._id]);

  if (error) return <ErrorState message={error} />;
  if (!stats) return <LoadingState />;

  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-800">Bảng điều khiển</h2>
      <p className="text-gray-500 text-sm mt-1">
        Xin chào {authUser?.username}, đây là hoạt động ReUseHub của bạn.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mt-6">
        <StatCard label="Bài đăng của tôi" value={stats.myListings} />
        <StatCard label="Đang có sẵn" value={stats.activeListings} />
        <StatCard
          label="Giao dịch hoàn tất"
          value={stats.completedTransactions}
        />
        <StatCard label="Đơn đang chờ" value={stats.pendingRequests} />
        <StatCard label="Đã lưu (wishlist)" value={stats.wishlistCount} />
      </div>

      <Section title="Thao tác nhanh">
        <div className="flex flex-wrap gap-3">
          <Link
            to="/create-post"
            className="text-white px-4 py-2 rounded text-sm"
            style={{ backgroundColor: PRIMARY }}
          >
            Đăng bài mới
          </Link>
          <Link
            to="/transactions"
            className="border border-gray-300 text-gray-700 px-4 py-2 rounded text-sm"
          >
            Giao dịch của tôi
          </Link>
          <Link
            to="/my-requests"
            className="border border-gray-300 text-gray-700 px-4 py-2 rounded text-sm"
          >
            Yêu cầu tặng / trao đổi
          </Link>
          <Link
            to="/sustainability"
            className="border border-gray-300 text-gray-700 px-4 py-2 rounded text-sm"
          >
            Tác động tái sử dụng
          </Link>
        </div>
      </Section>

      <Section title="Bài đăng gần đây của tôi">
        {listings.length === 0 ? (
          <EmptyState message="Bạn chưa đăng bài nào. Hãy đăng món đồ đầu tiên!" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[560px]">
              <thead>
                <tr className="text-left text-gray-500 border-b">
                  <th className="p-3">Tiêu đề</th>
                  <th className="p-3">Hình thức</th>
                  <th className="p-3">Giá</th>
                  <th className="p-3">Trạng thái</th>
                  <th className="p-3">Ngày đăng</th>
                </tr>
              </thead>
              <tbody>
                {listings.map((p) => (
                  <tr key={p._id} className="border-b last:border-0">
                    <td className="p-3">
                      <Link
                        to={`/post/${p._id}`}
                        className="font-medium text-gray-800 hover:underline"
                      >
                        {p.title}
                      </Link>
                    </td>
                    <td className="p-3">{listingTypeLabel(p.listingType)}</td>
                    <td className="p-3">{priceLabel(p)}</td>
                    <td className="p-3">{statusLabel(p.status)}</td>
                    <td className="p-3">
                      {new Date(p.createdAt).toLocaleDateString("vi-VN")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Section title="Danh sách đã lưu (wishlist)">
        {wishlist.length === 0 ? (
          <EmptyState message="Bạn chưa lưu bài đăng nào." />
        ) : (
          <ul className="space-y-2">
            {wishlist.map((b) =>
              b.postId ? (
                <li key={b._id} className="text-sm">
                  <Link
                    to={`/post/${b.postId._id}`}
                    className="text-gray-800 font-medium hover:underline"
                  >
                    {b.postId.title}
                  </Link>{" "}
                  <span className="text-gray-500">
                    · {listingTypeLabel(b.postId.listingType)} ·{" "}
                    {priceLabel(b.postId)}
                  </span>
                </li>
              ) : null
            )}
          </ul>
        )}
      </Section>
    </div>
  );
};

export default UserDashboard;
