import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { axiosInstance } from "../../lib/axios";
import { priceLabel } from "../../lib/listing";

// Gợi ý món đồ phù hợp để trao đổi — từ GET /api/ai/matches/:postId.
// Matching theo luật minh bạch (danh mục/khu vực/tình trạng), hiển thị lý do.
const AiMatches = ({ post }) => {
  const [matches, setMatches] = useState(null);

  useEffect(() => {
    if (!post?._id || post.listingType !== "SWAP") return;
    axiosInstance
      .get(`/ai/matches/${post._id}`)
      .then((res) => setMatches(res.data.data || []))
      .catch(() => setMatches([]));
  }, [post?._id, post?.listingType]);

  if (!post || post.listingType !== "SWAP" || matches === null) return null;

  return (
    <div className="border border-gray-200 rounded-lg p-4 mb-6">
      <h3 className="font-semibold mb-2">Gợi ý trao đổi phù hợp</h3>
      {matches.length === 0 ? (
        <p className="text-sm text-gray-500">
          Chưa tìm thấy món đồ nào phù hợp để gợi ý trao đổi.
        </p>
      ) : (
        <ul className="space-y-2">
          {matches.map(({ post: candidate, reasons }) => (
            <li key={candidate._id} className="text-sm">
              <Link
                to={`/post/${candidate._id}`}
                className="font-medium text-gray-800 hover:underline"
              >
                {candidate.title}
              </Link>{" "}
              <span className="text-gray-500">
                · {priceLabel(candidate)} · {reasons.join(" · ")}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default AiMatches;
