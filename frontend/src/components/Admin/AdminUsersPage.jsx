import React, { useState } from "react";
import { useSelector } from "react-redux";
import { gql, useMutation, useQuery } from "@apollo/client";

// Quản lý người dùng: xem danh sách, cấp/gỡ quyền admin, xoá tài khoản.
// Dùng lại query/mutation users, updateUser, deleteUser có sẵn của hệ thống.

const USERS_QUERY = gql`
  query AdminUsers {
    users {
      _id
      name
      email
      phoneNo
      isAdmin
      createdAt
    }
  }
`;

const UPDATE_USER_MUTATION = gql`
  mutation AdminUpdateUser($id: ID!, $input: UpdateUserInput!) {
    updateUser(id: $id, input: $input) {
      _id
      isAdmin
    }
  }
`;

const DELETE_USER_MUTATION = gql`
  mutation AdminDeleteUser($id: ID!) {
    deleteUser(id: $id) {
      msg
    }
  }
`;

const AdminUsersPage = () => {
  const { userInfo } = useSelector((state) => state.userLogin);
  const [keyword, setKeyword] = useState("");
  const [actionError, setActionError] = useState("");
  const { data, loading, error, refetch } = useQuery(USERS_QUERY, {
    fetchPolicy: "cache-and-network",
  });
  const [updateUser] = useMutation(UPDATE_USER_MUTATION);
  const [deleteUser] = useMutation(DELETE_USER_MUTATION);

  const runAction = async (fn) => {
    setActionError("");
    try {
      await fn();
      await refetch();
    } catch (err) {
      setActionError(err.message);
    }
  };

  const users = (data?.users || []).filter((u) => {
    if (!keyword) return true;
    const k = keyword.toLowerCase();
    return u.name.toLowerCase().includes(k) || u.email.toLowerCase().includes(k);
  });

  return (
    <>
      <div className="ac-page-head">
        <h1 className="ac-page-title">Quản lý người dùng</h1>
      </div>
      <section className="ac-panel">
        <div className="ac-filters">
          <input
            className="ac-input ac-filter-grow"
            type="text"
            placeholder="Tìm theo tên hoặc email..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
          />
        </div>
        {actionError && <p className="ac-alert-error">{actionError}</p>}
        {loading && !data ? (
          <p className="ac-empty">Đang tải...</p>
        ) : error ? (
          <p className="ac-alert-error">Không tải được danh sách: {error.message}</p>
        ) : users.length === 0 ? (
          <p className="ac-empty">Không có người dùng nào khớp.</p>
        ) : (
          <div className="ac-table-wrap">
            <table className="ac-table">
              <thead>
                <tr>
                  <th>Người dùng</th>
                  <th>Email</th>
                  <th>Số điện thoại</th>
                  <th>Vai trò</th>
                  <th>Ngày tham gia</th>
                  <th>Hành động</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const isSelf = userInfo && String(u._id) === String(userInfo._id);
                  return (
                    <tr key={u._id}>
                      <td className="ac-cell-strong">
                        {u.name}
                        {isSelf ? " (bạn)" : ""}
                      </td>
                      <td>{u.email}</td>
                      <td>{u.phoneNo || "—"}</td>
                      <td>
                        <span
                          className="ac-badge"
                          style={{ backgroundColor: u.isAdmin ? "#343a40" : "#6c757d" }}
                        >
                          {u.isAdmin ? "Admin" : "Người dùng"}
                        </span>
                      </td>
                      <td>{u.createdAt ? new Date(u.createdAt).toLocaleDateString("vi-VN") : "—"}</td>
                      <td>
                        <div className="ac-actions">
                          <button
                            type="button"
                            className="ac-btn ac-btn-sm"
                            disabled={isSelf}
                            title={isSelf ? "Không thể đổi quyền của chính mình" : undefined}
                            onClick={() =>
                              runAction(() =>
                                updateUser({ variables: { id: u._id, input: { isAdmin: !u.isAdmin } } })
                              )
                            }
                          >
                            {u.isAdmin ? "Gỡ admin" : "Cấp admin"}
                          </button>
                          <button
                            type="button"
                            className="ac-btn ac-btn-sm ac-btn-danger"
                            disabled={isSelf}
                            title={isSelf ? "Không thể xoá chính mình" : undefined}
                            onClick={() => {
                              if (window.confirm(`Xoá tài khoản "${u.name}" (${u.email})?`)) {
                                runAction(() => deleteUser({ variables: { id: u._id } }));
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

export default AdminUsersPage;
