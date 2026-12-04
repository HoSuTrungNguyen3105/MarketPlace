import React, { useState } from "react";
import { gql, useMutation, useQuery } from "@apollo/client";

// Quản lý yêu cầu trao đổi/nhận đồ (GIVE/SWAP) trên toàn hệ thống.

const REQUESTS_QUERY = gql`
  query AllExchangeRequests {
    exchangeRequests(scope: "ALL") {
      _id
      type
      status
      message
      senderName
      receiverName
      postTitle
      offeredPostTitle
      createdAt
    }
  }
`;

const RESPOND_MUTATION = gql`
  mutation RespondExchangeRequest($id: ID!, $action: String!) {
    respondExchangeRequest(id: $id, action: $action) {
      _id
      status
    }
  }
`;

const STATUS_META = {
  PENDING: { bg: "#f5b921", label: "Đang chờ" },
  ACCEPTED: { bg: "#4a7dff", label: "Đã chấp nhận" },
  REJECTED: { bg: "#f0564f", label: "Đã từ chối" },
  CANCELLED: { bg: "#6c757d", label: "Đã huỷ" },
  COMPLETED: { bg: "#343a40", label: "Đã hoàn tất" },
};

const AdminRequestsPage = () => {
  const [actionError, setActionError] = useState("");
  const { data, loading, error, refetch } = useQuery(REQUESTS_QUERY, {
    fetchPolicy: "cache-and-network",
  });
  const [respond] = useMutation(RESPOND_MUTATION);

  const runAction = async (fn) => {
    setActionError("");
    try {
      await fn();
      await refetch();
    } catch (err) {
      setActionError(err.message);
    }
  };

  const requests = data?.exchangeRequests || [];

  return (
    <>
      <div className="ac-page-head">
        <h1 className="ac-page-title">Yêu cầu trao đổi</h1>
      </div>
      <section className="ac-panel">
        {actionError && <p className="ac-alert-error">{actionError}</p>}
        {loading && !data ? (
          <p className="ac-empty">Đang tải...</p>
        ) : error ? (
          <p className="ac-alert-error">Không tải được danh sách: {error.message}</p>
        ) : requests.length === 0 ? (
          <p className="ac-empty">Chưa có yêu cầu trao đổi nào.</p>
        ) : (
          <div className="ac-table-wrap">
            <table className="ac-table">
              <thead>
                <tr>
                  <th>Bài đăng</th>
                  <th>Người gửi → Người nhận</th>
                  <th>Loại</th>
                  <th>Trạng thái</th>
                  <th>Ngày gửi</th>
                  <th>Hành động</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((r) => {
                  const meta = STATUS_META[r.status] || STATUS_META.PENDING;
                  return (
                    <tr key={r._id}>
                      <td>
                        <span className="ac-cell-strong">{r.postTitle || "—"}</span>
                        {r.offeredPostTitle && (
                          <span className="ac-cell-sub">Đổi lấy: {r.offeredPostTitle}</span>
                        )}
                        {r.message && <span className="ac-cell-sub">“{r.message}”</span>}
                      </td>
                      <td>
                        {r.senderName || "—"} → {r.receiverName || "—"}
                      </td>
                      <td>{r.type === "GIVE" ? "Nhận đồ tặng" : "Trao đổi"}</td>
                      <td>
                        <span className="ac-badge" style={{ backgroundColor: meta.bg }}>{meta.label}</span>
                      </td>
                      <td>{new Date(r.createdAt).toLocaleDateString("vi-VN")}</td>
                      <td>
                        <div className="ac-actions">
                          {r.status === "PENDING" && (
                            <>
                              <button type="button" className="ac-btn ac-btn-sm ac-btn-ok" onClick={() => runAction(() => respond({ variables: { id: r._id, action: "ACCEPT" } }))}>
                                Chấp nhận
                              </button>
                              <button type="button" className="ac-btn ac-btn-sm ac-btn-danger" onClick={() => runAction(() => respond({ variables: { id: r._id, action: "REJECT" } }))}>
                                Từ chối
                              </button>
                            </>
                          )}
                          {r.status === "ACCEPTED" && (
                            <button type="button" className="ac-btn ac-btn-sm ac-btn-primary" onClick={() => runAction(() => respond({ variables: { id: r._id, action: "COMPLETE" } }))}>
                              Hoàn tất
                            </button>
                          )}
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

export default AdminRequestsPage;
