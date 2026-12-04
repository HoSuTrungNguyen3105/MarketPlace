import React, { useState } from "react";
import { gql, useMutation, useQuery } from "@apollo/client";
import { listingTypeLabel } from "../../lib/listing";
import {
  ADMIN_POSTS_QUERY,
  DELETE_POST_MUTATION,
  MODERATE_MUTATION,
} from "./AdminPostsPage";

// Kiểm duyệt: hàng chờ duyệt + danh sách bài bị báo cáo.

const CLEAR_REPORTS_MUTATION = gql`
  mutation ClearPostReports($id: ID!) {
    clearPostReports(id: $id) {
      _id
      reportsCount
    }
  }
`;

const PostRow = ({ post, children }) => (
  <tr>
    <td>
      <span className="ac-cell-strong">{post.title}</span>
      <span className="ac-cell-sub">{post.description?.slice(0, 80)}</span>
    </td>
    <td>{post.ownerName || "—"}</td>
    <td>{listingTypeLabel(post.listingType)}</td>
    <td>{new Date(post.createdAt).toLocaleDateString("vi-VN")}</td>
    <td>
      <div className="ac-actions">{children}</div>
    </td>
  </tr>
);

const AdminModerationPage = () => {
  const [actionError, setActionError] = useState("");
  const { data, loading, error, refetch } = useQuery(ADMIN_POSTS_QUERY, {
    variables: { keyword: null, status: null, moderationStatus: null, listingType: null },
    fetchPolicy: "cache-and-network",
  });
  const [moderatePost] = useMutation(MODERATE_MUTATION);
  const [deletePost] = useMutation(DELETE_POST_MUTATION);
  const [clearReports] = useMutation(CLEAR_REPORTS_MUTATION);

  const runAction = async (fn) => {
    setActionError("");
    try {
      await fn();
      await refetch();
    } catch (err) {
      setActionError(err.message);
    }
  };

  const posts = data?.adminPosts || [];
  const pending = posts.filter((p) => p.moderationStatus === "pending");
  const reported = posts.filter((p) => p.reportsCount > 0);

  return (
    <>
      <div className="ac-page-head">
        <h1 className="ac-page-title">Kiểm duyệt</h1>
      </div>
      {actionError && <p className="ac-alert-error">{actionError}</p>}

      <section className="ac-panel ac-section">
        <h3 className="ac-panel-title">Chờ kiểm duyệt ({pending.length})</h3>
        {loading && !data ? (
          <p className="ac-empty">Đang tải...</p>
        ) : error ? (
          <p className="ac-alert-error">Không tải được dữ liệu: {error.message}</p>
        ) : pending.length === 0 ? (
          <p className="ac-empty">Không có bài nào đang chờ duyệt.</p>
        ) : (
          <div className="ac-table-wrap">
            <table className="ac-table">
              <thead>
                <tr>
                  <th>Bài đăng</th>
                  <th>Người đăng</th>
                  <th>Hình thức</th>
                  <th>Ngày đăng</th>
                  <th>Hành động</th>
                </tr>
              </thead>
              <tbody>
                {pending.map((p) => (
                  <PostRow key={p._id} post={p}>
                    <button type="button" className="ac-btn ac-btn-sm ac-btn-ok" onClick={() => runAction(() => moderatePost({ variables: { id: p._id, action: "APPROVE" } }))}>
                      Duyệt
                    </button>
                    <button type="button" className="ac-btn ac-btn-sm ac-btn-danger" onClick={() => runAction(() => moderatePost({ variables: { id: p._id, action: "REJECT" } }))}>
                      Từ chối
                    </button>
                  </PostRow>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="ac-panel ac-section">
        <h3 className="ac-panel-title">Bài bị báo cáo ({reported.length})</h3>
        {reported.length === 0 ? (
          <p className="ac-empty">Không có bài nào bị báo cáo.</p>
        ) : (
          <div className="ac-table-wrap">
            <table className="ac-table">
              <thead>
                <tr>
                  <th>Bài đăng</th>
                  <th>Người đăng</th>
                  <th>Hình thức</th>
                  <th>Ngày đăng</th>
                  <th>Hành động</th>
                </tr>
              </thead>
              <tbody>
                {reported.map((p) => (
                  <PostRow key={p._id} post={p}>
                    <span className="ac-badge" style={{ backgroundColor: "#f0564f" }}>
                      {p.reportsCount} báo cáo
                    </span>
                    <button type="button" className="ac-btn ac-btn-sm" onClick={() => runAction(() => clearReports({ variables: { id: p._id } }))}>
                      Bỏ qua báo cáo
                    </button>
                    {p.status !== "HIDDEN" && (
                      <button type="button" className="ac-btn ac-btn-sm ac-btn-warn" onClick={() => runAction(() => moderatePost({ variables: { id: p._id, action: "HIDE" } }))}>
                        Ẩn bài
                      </button>
                    )}
                    <button
                      type="button"
                      className="ac-btn ac-btn-sm ac-btn-danger"
                      onClick={() => {
                        if (window.confirm(`Xoá hẳn bài "${p.title}"?`)) {
                          runAction(() => deletePost({ variables: { id: p._id } }));
                        }
                      }}
                    >
                      Xoá
                    </button>
                  </PostRow>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
};

export default AdminModerationPage;
