import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { Alert, Col, Row } from "react-bootstrap";
import PostForm from "../components/Post/PostForm";

// Trang đăng bài phía user. Bài gửi xong ở trạng thái chờ kiểm duyệt
// (trừ khi tài khoản là admin thì được duyệt ngay).

const CreatePostScreen = () => {
  const { userInfo } = useSelector((state) => state.userLogin);
  const [created, setCreated] = useState(null);

  return (
    <Row className="justify-content-md-center">
      <Col md={8}>
        <h1>Đăng bài</h1>
        {!userInfo ? (
          <Alert variant="info">
            Bạn cần <Link to="/login">đăng nhập</Link> để đăng bài.
          </Alert>
        ) : created ? (
          <>
            <Alert variant="success">
              Đã đăng bài <strong>{created.title}</strong>.{" "}
              {created.moderationStatus === "approved"
                ? "Bài của bạn đã được duyệt và đang hiển thị công khai."
                : "Bài của bạn đang chờ admin kiểm duyệt, duyệt xong sẽ hiển thị ở mục Bài đăng."}
            </Alert>
            <p>
              <Link to="/dashboard" className="btn btn-dark mr-2">
                Về Dashboard của tôi
              </Link>
              <Link to="/posts" className="btn btn-outline-dark">
                Xem mục Bài đăng
              </Link>
            </p>
          </>
        ) : (
          <PostForm onSuccess={setCreated} />
        )}
      </Col>
    </Row>
  );
};

export default CreatePostScreen;
