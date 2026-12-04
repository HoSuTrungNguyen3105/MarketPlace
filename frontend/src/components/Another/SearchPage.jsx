import React, { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import Loading from "./Loading";
import Post from "../Post/Post";
import { usePostStore } from "../../store/userPostStore";
import { useAuthStore } from "../../store/useAuthStore";

// Trang tìm kiếm: gọi API thật GET /api/post/allProducts?q=<từ khoá>
// (trước đây component này không hề fetch dữ liệu).
const SearchPage = () => {
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const q = searchParams.get("q") || "";

  const { posts, isLoading, fetchPosts, pagination } = usePostStore();
  const { authUser } = useAuthStore();
  const [page, setPage] = useState(1);
  const loadingArrayCard = new Array(8).fill(null);

  useEffect(() => {
    setPage(1);
  }, [q]);

  useEffect(() => {
    fetchPosts({ q, page, limit: 12 });
  }, [fetchPosts, q, page]);

  const totalPages = pagination?.totalPages || 1;

  return (
    <section className="bg-white">
      <div className="container mx-auto p-4">
        <p className="font-semibold">
          Kết quả tìm kiếm cho “{q}”: {pagination?.total ?? posts.length} bài
          đăng
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 py-4 gap-4">
          {posts.map((p) => (
            <Post
              key={p._id}
              data={p}
              currentUserId={authUser?._id}
              authUserId={authUser?._id}
            />
          ))}

          {isLoading &&
            loadingArrayCard.map((_, index) => (
              <Loading key={"loadingsearchpage" + index} />
            ))}
        </div>

        {!isLoading && posts.length === 0 && (
          <div className="flex flex-col justify-center items-center w-full mx-auto py-10">
            <p className="font-semibold my-2">
              Không tìm thấy bài đăng nào phù hợp.
            </p>
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex justify-center gap-2 py-4">
            <button
              className="bg-gray-500 text-white py-2 px-4 rounded"
              disabled={page === 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Trang trước
            </button>
            <span className="py-2 px-2 text-sm text-gray-600">
              Trang {page}/{totalPages}
            </span>
            <button
              className="bg-blue-500 text-white py-2 px-4 rounded"
              disabled={page === totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Trang sau
            </button>
          </div>
        )}
      </div>
    </section>
  );
};

export default SearchPage;
