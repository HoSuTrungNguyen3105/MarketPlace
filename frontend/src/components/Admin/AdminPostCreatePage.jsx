import React, { useState } from "react";
import { Link } from "react-router-dom";
import PostForm from "../Post/PostForm";

// Tạo bài đăng ngay trong Admin Console. Bài của admin được duyệt ngay.

const AdminPostCreatePage = () => {
  const [created, setCreated] = useState(null);

  return (
    <>
      <div className="ac-page-head">
        <h1 className="ac-page-title">Tạo bài đăng</h1>
        <Link to="/admin-dashboard/posts" className="ac-btn">
          ← Danh sách bài đăng
        </Link>
      </div>
      <section className="ac-panel ac-form-panel">
        {created ? (
          <>
            <p className="ac-alert-success">
              Đã đăng bài <strong>{created.title}</strong> — bài của admin được duyệt ngay và
              đang hiển thị ở mục Bài đăng.
            </p>
            <div className="ac-actions">
              <button type="button" className="ac-btn ac-btn-primary" onClick={() => setCreated(null)}>
                Đăng thêm bài khác
              </button>
              <Link to="/posts" className="ac-btn">
                Xem mục Bài đăng
              </Link>
            </div>
          </>
        ) : (
          <PostForm onSuccess={setCreated} />
        )}
      </section>
    </>
  );
};

export default AdminPostCreatePage;
