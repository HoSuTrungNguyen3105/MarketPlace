import React, { useState } from "react";
import { axiosInstance } from "../../lib/axios";
import { useAuthStore } from "../../store/useAuthStore";
import toast from "react-hot-toast";

const REASONS = [
  "Hàng giả / không đúng mô tả",
  "Lừa đảo",
  "Nội dung không phù hợp",
  "Spam",
  "Khác",
];

// Nút báo cáo bài đăng — gửi về POST /api/reports (admin xử lý ở /admin/reports)
const ReportButton = ({ postId }) => {
  const { authUser } = useAuthStore();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(REASONS[0]);
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!authUser) return null;

  const submit = async () => {
    setSubmitting(true);
    try {
      await axiosInstance.post("/reports", { postId, reason, details });
      toast.success("Đã gửi báo cáo. Admin sẽ xem xét.");
      setOpen(false);
    } catch (err) {
      toast.error(err.response?.data?.message || "Gửi báo cáo thất bại.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="text-sm text-gray-500 hover:text-red-500 underline"
      >
        Báo cáo bài đăng này
      </button>
    );
  }

  return (
    <div className="border border-gray-200 rounded-lg p-4 mt-2">
      <h4 className="font-semibold mb-2 text-sm">Báo cáo bài đăng</h4>
      <select
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        className="w-full border border-gray-300 rounded px-3 py-2 text-sm bg-white mb-2"
      >
        {REASONS.map((r) => (
          <option key={r} value={r}>
            {r}
          </option>
        ))}
      </select>
      <textarea
        value={details}
        onChange={(e) => setDetails(e.target.value)}
        placeholder="Chi tiết thêm (tuỳ chọn)"
        className="w-full border border-gray-300 rounded px-3 py-2 text-sm mb-2"
        rows={2}
      />
      <div className="flex gap-2">
        <button
          onClick={submit}
          disabled={submitting}
          className="bg-red-500 text-white px-3 py-1.5 rounded text-sm hover:bg-red-600"
        >
          {submitting ? "Đang gửi..." : "Gửi báo cáo"}
        </button>
        <button
          onClick={() => setOpen(false)}
          className="border border-gray-300 text-gray-700 px-3 py-1.5 rounded text-sm"
        >
          Huỷ
        </button>
      </div>
    </div>
  );
};

export default ReportButton;
