import React, { useEffect, useState } from "react";
import { axiosInstance } from "../../lib/axios";

// Uy tín người dùng — tính từ Reviews thật sau các giao dịch hoàn tất
// (GET /api/exchange/reviews/user/:userId). Chưa có đánh giá thì nói rõ,
// không hiển thị số liệu mẫu.
const Reputation = ({ userId, showList = true }) => {
  const [summary, setSummary] = useState(null);
  const [reviews, setReviews] = useState([]);

  useEffect(() => {
    if (!userId) return;
    axiosInstance
      .get(`/exchange/reviews/user/${userId}`)
      .then((res) => {
        setSummary(res.data.summary);
        setReviews(res.data.reviews || []);
      })
      .catch(() => {
        setSummary({ totalReviews: 0, averageRating: 0 });
        setReviews([]);
      });
  }, [userId]);

  if (!summary) {
    return <p className="text-sm text-gray-400">Đang tải đánh giá...</p>;
  }

  return (
    <div>
      <div className="flex items-center gap-2">
        {summary.totalReviews > 0 ? (
          <>
            <span className="text-yellow-500 text-xl">
              &#9733; {summary.averageRating}
            </span>
            <span className="text-sm text-gray-500">
              ({summary.totalReviews} đánh giá từ giao dịch đã hoàn tất)
            </span>
          </>
        ) : (
          <span className="text-sm text-gray-500">
            Chưa có đánh giá nào từ giao dịch đã hoàn tất.
          </span>
        )}
      </div>
      {showList && reviews.length > 0 && (
        <ul className="mt-3 space-y-2">
          {reviews.slice(0, 5).map((r) => (
            <li key={r._id} className="text-sm text-gray-600">
              <span className="text-yellow-500">
                {"★".repeat(r.rating)}
                {"☆".repeat(5 - r.rating)}
              </span>{" "}
              <strong>{r.reviewerId?.username || "Người dùng"}</strong>
              {r.comment ? ` — ${r.comment}` : ""}{" "}
              <span className="text-gray-400">
                · {new Date(r.createdAt).toLocaleDateString("vi-VN")}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default Reputation;
