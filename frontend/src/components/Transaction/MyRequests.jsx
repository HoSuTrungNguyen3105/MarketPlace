import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { axiosInstance } from "../../lib/axios";
import { useAuthStore } from "../../store/useAuthStore";
import { EmptyState, ErrorState, LoadingState } from "../Dashboard/widgets";
import toast from "react-hot-toast";

const STATUS_LABELS = {
  PENDING: "Đang chờ",
  ACCEPTED: "Đã chấp nhận",
  REJECTED: "Đã từ chối",
  CANCELLED: "Đã huỷ",
  COMPLETED: "Đã hoàn tất",
};

// Trang "Yêu cầu tặng / trao đổi": hộp thư đến (người khác gửi cho tôi) và
// hộp thư đi (tôi gửi), thao tác theo đúng vòng trạng thái ở server.
const MyRequests = () => {
  const { authUser } = useAuthStore();
  const [box, setBox] = useState("inbox");
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reviewForms, setReviewForms] = useState({}); // {requestId: {rating, comment}}

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axiosInstance.get("/exchange/requests", {
        params: { box },
      });
      setRequests(res.data.requests || []);
      setError(null);
    } catch (err) {
      setError(err.response?.data?.message || "Không tải được yêu cầu.");
    } finally {
      setLoading(false);
    }
  }, [box]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const changeStatus = async (id, status) => {
    try {
      await axiosInstance.patch(`/exchange/requests/${id}/status`, { status });
      toast.success("Đã cập nhật trạng thái.");
      fetchRequests();
    } catch (err) {
      toast.error(err.response?.data?.message || "Thao tác thất bại.");
    }
  };

  const submitReview = async (id) => {
    const form = reviewForms[id] || { rating: 5, comment: "" };
    try {
      await axiosInstance.post("/exchange/reviews", {
        requestId: id,
        rating: Number(form.rating),
        comment: form.comment,
      });
      toast.success("Đã gửi đánh giá.");
      fetchRequests();
    } catch (err) {
      toast.error(err.response?.data?.message || "Gửi đánh giá thất bại.");
    }
  };

  const btn =
    "text-xs px-3 py-1.5 rounded border border-gray-300 text-gray-700 hover:bg-gray-100";
  const tabBtn = (active) =>
    `px-4 py-2 rounded text-sm ${
      active ? "text-white" : "border border-gray-300 text-gray-700"
    }`;

  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-800 mb-4">
        Yêu cầu tặng / trao đổi
      </h2>
      <div className="flex gap-2 mb-5">
        <button
          className={tabBtn(box === "inbox")}
          style={box === "inbox" ? { backgroundColor: "#007bff" } : {}}
          onClick={() => setBox("inbox")}
        >
          Đến tôi
        </button>
        <button
          className={tabBtn(box === "outbox")}
          style={box === "outbox" ? { backgroundColor: "#007bff" } : {}}
          onClick={() => setBox("outbox")}
        >
          Tôi gửi đi
        </button>
      </div>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} />
      ) : requests.length === 0 ? (
        <EmptyState
          message={
            box === "inbox"
              ? "Chưa có yêu cầu nào gửi đến bạn."
              : "Bạn chưa gửi yêu cầu nào."
          }
        />
      ) : (
        <div className="space-y-4">
          {requests.map((r) => {
            const isReceiver = r.receiverId?._id === authUser?._id;
            const other = isReceiver ? r.senderId : r.receiverId;
            const form = reviewForms[r._id] || { rating: 5, comment: "" };
            return (
              <div
                key={r._id}
                className="bg-white border border-gray-200 rounded-lg shadow-sm p-5"
              >
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span
                    className="text-xs font-semibold text-white px-2 py-1 rounded"
                    style={{ backgroundColor: "#007bff" }}
                  >
                    {r.type === "GIVE" ? "Nhận đồ tặng" : "Trao đổi"}
                  </span>
                  <span className="text-xs text-gray-600 border border-gray-300 px-2 py-1 rounded">
                    {STATUS_LABELS[r.status] || r.status}
                  </span>
                  <span className="text-xs text-gray-400">
                    {new Date(r.createdAt).toLocaleString("vi-VN")}
                  </span>
                </div>

                <p className="text-sm text-gray-700">
                  {isReceiver ? "Từ" : "Tới"}:{" "}
                  <strong>{other?.username || "—"}</strong>
                </p>
                <p className="text-sm text-gray-700 mt-1">
                  Món đồ:{" "}
                  <Link
                    to={`/post/${r.postId?._id}`}
                    className="font-medium hover:underline"
                  >
                    {r.postId?.title || "(bài đăng đã xoá)"}
                  </Link>
                </p>
                {r.type === "SWAP" && (
                  <p className="text-sm text-gray-700 mt-1">
                    Đổi bằng:{" "}
                    <Link
                      to={`/post/${r.offeredPostId?._id}`}
                      className="font-medium hover:underline"
                    >
                      {r.offeredPostId?.title || "(bài đăng đã xoá)"}
                    </Link>
                  </p>
                )}
                {r.message && (
                  <p className="text-sm text-gray-500 mt-1">
                    “{r.message}”
                  </p>
                )}

                <div className="flex flex-wrap gap-2 mt-3">
                  {isReceiver && r.status === "PENDING" && (
                    <>
                      <button
                        className={btn}
                        onClick={() => changeStatus(r._id, "ACCEPTED")}
                      >
                        Chấp nhận
                      </button>
                      <button
                        className={btn}
                        onClick={() => changeStatus(r._id, "REJECTED")}
                      >
                        Từ chối
                      </button>
                    </>
                  )}
                  {!isReceiver &&
                    ["PENDING", "ACCEPTED"].includes(r.status) && (
                      <button
                        className={btn}
                        onClick={() => changeStatus(r._id, "CANCELLED")}
                      >
                        Huỷ yêu cầu
                      </button>
                    )}
                  {r.status === "ACCEPTED" && (
                    <button
                      className={btn}
                      onClick={() => changeStatus(r._id, "COMPLETED")}
                    >
                      Xác nhận đã giao nhận xong
                    </button>
                  )}
                </div>

                {r.status === "COMPLETED" && !r.myReviewed && (
                  <div className="mt-4 border-t pt-3">
                    <p className="text-sm font-semibold text-gray-700 mb-2">
                      Đánh giá đối tác
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={form.rating}
                        onChange={(e) =>
                          setReviewForms((prev) => ({
                            ...prev,
                            [r._id]: { ...form, rating: e.target.value },
                          }))
                        }
                        className="border border-gray-300 rounded px-2 py-1.5 text-sm bg-white"
                      >
                        {[5, 4, 3, 2, 1].map((n) => (
                          <option key={n} value={n}>
                            {n} sao
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={form.comment}
                        onChange={(e) =>
                          setReviewForms((prev) => ({
                            ...prev,
                            [r._id]: { ...form, comment: e.target.value },
                          }))
                        }
                        placeholder="Nhận xét (tuỳ chọn)"
                        className="flex-1 min-w-[200px] border border-gray-300 rounded px-3 py-1.5 text-sm"
                      />
                      <button
                        className={btn}
                        onClick={() => submitReview(r._id)}
                      >
                        Gửi đánh giá
                      </button>
                    </div>
                  </div>
                )}
                {r.status === "COMPLETED" && r.myReviewed && (
                  <p className="text-xs text-gray-400 mt-3">
                    Bạn đã đánh giá giao dịch này.
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default MyRequests;
