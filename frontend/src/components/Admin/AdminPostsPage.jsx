import React, { useState } from "react";
import { Link } from "react-router-dom";
import { gql, useMutation, useQuery } from "@apollo/client";
import { CATEGORIES } from "../../lib/categories";
import { listingTypeLabel, statusLabel } from "../../lib/listing";

// Quản lý bài đăng ReUseHub: lọc/tìm kiếm + duyệt, từ chối, ẩn, khôi phục, xoá.

export const ADMIN_POSTS_QUERY = gql`
  query AdminPosts($keyword: String, $status: String, $moderationStatus: String, $listingType: String) {
    adminPosts(keyword: $keyword, status: $status, moderationStatus: $moderationStatus, listingType: $listingType, limit: 200) {
      _id
      title
      description
      category
      listingType
      price
      status
      moderationStatus
      reportsCount
      ownerName
      createdAt
    }
  }
`;

export const MODERATE_MUTATION = gql`
  mutation ModeratePost($id: ID!, $action: String!) {
    moderatePost(id: $id, action: $action) {
      _id
      status
      moderationStatus
    }
  }
`;

export const DELETE_POST_MUTATION = gql`
  mutation DeletePost($id: ID!) {
    deletePost(id: $id) {
      msg
    }
  }
`;

export const MODERATION_BADGE = {
  approved: { bg: "#0bbfa5", label: "Đã duyệt" },
  pending: { bg: "#f5b921", label: "Chờ duyệt" },
  rejected: { bg: "#f0564f", label: "Đã từ chối" },
};

export const STATUS_BADGE = {
  AVAILABLE: "#0bbfa5",
  active: "#0bbfa5",
  RESERVED: "#4a7dff",
  COMPLETED: "#343a40",
  archived: "#343a40",
  HIDDEN: "#f0564f",
  deleted: "#f0564f",
  REJECTED: "#f0564f",
};

const categoryName = (id) =>
  CATEGORIES.find((c) => c.id === Number(id))?.name || `Danh mục ${id}`;

const AdminPostsPage = () => {
  const [keyword, setKeyword] = useState("");
  const [status, setStatus] = useState("");
  const [moderationStatus, setModerationStatus] = useState("");
  const [listingType, setListingType] = useState("");
  const [actionError, setActionError] = useState("");

  const { data, loading, error, refetch } = useQuery(ADMIN_POSTS_QUERY, {
    variables: {
      keyword: keyword || null,
      status: status || null,
      moderationStatus: moderationStatus || null,
      listingType: listingType || null,
    },
    fetchPolicy: "cache-and-network",
  });
  const [moderatePost] = useMutation(MODERATE_MUTATION);
  const [deletePost] = useMutation(DELETE_POST_MUTATION);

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

  return (
    <>
      <div className="ac-page-head">
        <h1 className="ac-page-title">Quản lý bài đăng</h1>
        <Link to="/admin-dashboard/posts/new" className="ac-btn ac-btn-primary">
          + Tạo bài đăng
        </Link>
      </div>

      <section className="ac-panel">
        <div className="ac-filters">
          <input
            className="ac-input ac-filter-grow"
            type="text"
            placeholder="Tìm theo tiêu đề..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
          />
          <select className="ac-input" value={listingType} onChange={(e) => setListingType(e.target.value)}>
            <option value="">Tất cả hình thức</option>
            <option value="GIVE">Tặng</option>
            <option value="SWAP">Trao đổi</option>
            <option value="SELL">Bán</option>
          </select>
          <select className="ac-input" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Tất cả trạng thái</option>
            <option value="AVAILABLE">Đang có sẵn</option>
            <option value="RESERVED">Đã đặt trước</option>
            <option value="COMPLETED">Đã hoàn tất</option>
            <option value="HIDDEN">Đã ẩn</option>
          </select>
          <select className="ac-input" value={moderationStatus} onChange={(e) => setModerationStatus(e.target.value)}>
            <option value="">Tất cả kiểm duyệt</option>
            <option value="pending">Chờ duyệt</option>
            <option value="approved">Đã duyệt</option>
            <option value="rejected">Đã từ chối</option>
          </select>
        </div>

        {actionError && <p className="ac-alert-error">{actionError}</p>}
        {loading && !data ? (
          <p className="ac-empty">Đang tải...</p>
        ) : error ? (
          <p className="ac-alert-error">Không tải được danh sách: {error.message}</p>
        ) : posts.length === 0 ? (
          <p className="ac-empty">Không có bài đăng nào khớp bộ lọc.</p>
        ) : (
          <div className="ac-table-wrap">
            <table className="ac-table">
              <thead>
                <tr>
                  <th>Bài đăng</th>
                  <th>Người đăng</th>
                  <th>Hình thức</th>
                  <th>Giá</th>
                  <th>Trạng thái</th>
                  <th>Kiểm duyệt</th>
                  <th>Ngày đăng</th>
                  <th>Hành động</th>
                </tr>
              </thead>
              <tbody>
                {posts.map((p) => {
                  const mod = MODERATION_BADGE[p.moderationStatus] || MODERATION_BADGE.pending;
                  return (
                    <tr key={p._id}>
                      <td>
                        <span className="ac-cell-strong">{p.title}</span>
                        <span className="ac-cell-sub">
                          {categoryName(p.category)}
                          {p.reportsCount > 0 ? ` · ${p.reportsCount} báo cáo` : ""}
                        </span>
                      </td>
                      <td>{p.ownerName || "—"}</td>
                      <td>{listingTypeLabel(p.listingType)}</td>
                      <td>{p.listingType === "GIVE" ? "Miễn phí" : `${Number(p.price || 0).toLocaleString("vi-VN")} đ`}</td>
                      <td>
                        <span className="ac-badge" style={{ backgroundColor: STATUS_BADGE[p.status] || "#6c757d" }}>
                          {statusLabel(p.status)}
                        </span>
                      </td>
                      <td>
                        <span className="ac-badge" style={{ backgroundColor: mod.bg }}>{mod.label}</span>
                      </td>
                      <td>{new Date(p.createdAt).toLocaleDateString("vi-VN")}</td>
                      <td>
                        <div className="ac-actions">
                          {p.moderationStatus !== "approved" && (
                            <button type="button" className="ac-btn ac-btn-sm ac-btn-ok" onClick={() => runAction(() => moderatePost({ variables: { id: p._id, action: "APPROVE" } }))}>
                              Duyệt
                            </button>
                          )}
                          {p.moderationStatus !== "rejected" && (
                            <button type="button" className="ac-btn ac-btn-sm ac-btn-warn" onClick={() => runAction(() => moderatePost({ variables: { id: p._id, action: "REJECT" } }))}>
                              Từ chối
                            </button>
                          )}
                          {p.status !== "HIDDEN" ? (
                            <button type="button" className="ac-btn ac-btn-sm" onClick={() => runAction(() => moderatePost({ variables: { id: p._id, action: "HIDE" } }))}>
                              Ẩn
                            </button>
                          ) : (
                            <button type="button" className="ac-btn ac-btn-sm" onClick={() => runAction(() => moderatePost({ variables: { id: p._id, action: "RESTORE" } }))}>
                              Khôi phục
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
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
};

export default AdminPostsPage;
