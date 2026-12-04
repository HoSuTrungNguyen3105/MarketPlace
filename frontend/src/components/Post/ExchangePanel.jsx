import React, { useEffect, useState } from "react";
import { axiosInstance } from "../../lib/axios";
import { useAuthStore } from "../../store/useAuthStore";
import toast from "react-hot-toast";

// Panel gửi yêu cầu cho bài GIVE / SWAP ở trang chi tiết:
// - GIVE: gửi yêu cầu nhận đồ (kèm lời nhắn tuỳ chọn)
// - SWAP: chọn 1 món đồ của mình để đề nghị trao đổi
// - SELL: không hiển thị (dùng luồng giao dịch mua bán hiện có)
// Mọi kiểm tra quyền sở hữu/trạng thái/trùng lặp đều do server thực hiện.
const ExchangePanel = ({ post }) => {
  const { authUser } = useAuthStore();
  const [message, setMessage] = useState("");
  const [offeredPostId, setOfferedPostId] = useState("");
  const [myPosts, setMyPosts] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const isOwner = authUser?._id === post?.userId?._id;
  const type = post?.listingType;
  const available =
    post &&
    ["AVAILABLE", "active"].includes(post.status) &&
    post.isAvailable !== false;

  useEffect(() => {
    if (type === "SWAP" && authUser?._id && !isOwner) {
      axiosInstance
        .get(`/post/user/${authUser._id}`, { params: { limit: 100 } })
        .then((res) =>
          setMyPosts(
            (res.data.data || []).filter(
              (p) =>
                ["AVAILABLE", "active"].includes(p.status) &&
                p.isAvailable !== false
            )
          )
        )
        .catch(() => setMyPosts([]));
    }
  }, [type, authUser?._id, isOwner]);

  if (!post || type === "SELL" || isOwner) return null;

  const submit = async () => {
    if (type === "SWAP" && !offeredPostId) {
      toast.error("Hãy chọn món đồ của bạn để đề nghị trao đổi.");
      return;
    }
    setSubmitting(true);
    try {
      await axiosInstance.post("/exchange/requests", {
        postId: post._id,
        offeredPostId: type === "SWAP" ? offeredPostId : undefined,
        message,
      });
      setSent(true);
      toast.success(
        type === "GIVE"
          ? "Đã gửi yêu cầu nhận đồ."
          : "Đã gửi đề nghị trao đổi."
      );
    } catch (err) {
      toast.error(err.response?.data?.message || "Gửi yêu cầu thất bại.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="border border-gray-200 rounded-lg p-4 mb-6">
      <h3 className="font-semibold mb-2">
        {type === "GIVE" ? "Xin nhận đồ tặng" : "Đề nghị trao đổi"}
      </h3>
      {!authUser ? (
        <p className="text-sm text-gray-500">
          Đăng nhập để gửi yêu cầu cho người đăng.
        </p>
      ) : !available ? (
        <p className="text-sm text-gray-500">
          Bài đăng này hiện không còn khả dụng để giao dịch.
        </p>
      ) : sent ? (
        <p className="text-sm text-gray-600">
          Đã gửi yêu cầu. Bạn có thể theo dõi ở mục “Yêu cầu tặng / trao đổi”
          trong Dashboard.
        </p>
      ) : (
        <div className="space-y-3">
          {type === "SWAP" && (
            <select
              value={offeredPostId}
              onChange={(e) => setOfferedPostId(e.target.value)}
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm bg-white"
            >
              <option value="">— Chọn món đồ của bạn để đổi —</option>
              {myPosts.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.title}
                </option>
              ))}
            </select>
          )}
          {type === "SWAP" && myPosts.length === 0 && (
            <p className="text-sm text-gray-500">
              Bạn chưa có bài đăng khả dụng nào để mang ra trao đổi.
            </p>
          )}
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Lời nhắn cho người đăng (tuỳ chọn)"
            className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
            rows={3}
          />
          <button
            onClick={submit}
            disabled={submitting}
            className="w-full text-white py-3 rounded-lg"
            style={{ backgroundColor: "#007bff" }}
          >
            {submitting
              ? "Đang gửi..."
              : type === "GIVE"
              ? "Gửi yêu cầu nhận đồ"
              : "Gửi đề nghị trao đổi"}
          </button>
        </div>
      )}
    </div>
  );
};

export default ExchangePanel;
