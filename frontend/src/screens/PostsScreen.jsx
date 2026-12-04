import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { gql, useMutation, useQuery } from "@apollo/client";
import { Alert, Badge, Button, Card, Col, Form, Row, Spinner } from "react-bootstrap";
import { CATEGORIES } from "../lib/categories";
import { conditionLabel, listingTypeLabel } from "../lib/listing";

// Mục Bài đăng công khai: chỉ hiện bài đã được duyệt + đang có sẵn.
// User đã đăng nhập có thể gửi yêu cầu Nhận (bài Tặng) / Đổi (bài Trao đổi).

const BROWSE_QUERY = gql`
  query BrowsePosts($keyword: String, $category: Int, $listingType: String) {
    browsePosts(keyword: $keyword, category: $category, listingType: $listingType) {
      _id
      title
      description
      category
      listingType
      price
      condition
      images
      location
      ownerId
      ownerName
      createdAt
    }
  }
`;

// Query riêng vì myListings bắt buộc đăng nhập — gộp chung sẽ làm
// khách chưa đăng nhập lỗi cả danh sách công khai.
const MY_LISTINGS_QUERY = gql`
  query MyListingsForSwap {
    myListings(limit: 50) {
      _id
      title
      status
    }
  }
`;

const CREATE_REQUEST = gql`
  mutation CreateExchangeRequest($postId: ID!, $offeredPostId: ID, $message: String) {
    createExchangeRequest(postId: $postId, offeredPostId: $offeredPostId, message: $message) {
      _id
      status
    }
  }
`;

const categoryName = (id) =>
  CATEGORIES.find((c) => c.id === Number(id))?.name || "Khác";

const TYPE_BADGE = { GIVE: "success", SWAP: "info", SELL: "dark" };

const PostCard = ({ post, userInfo, myPosts }) => {
  const [offeredPostId, setOfferedPostId] = useState("");
  const [notice, setNotice] = useState(null);
  const [createRequest, { loading }] = useMutation(CREATE_REQUEST);

  const isOwner = userInfo && String(post.ownerId) === String(userInfo._id);
  const canRequest =
    userInfo && !isOwner && (post.listingType === "GIVE" || post.listingType === "SWAP");

  const sendRequest = async () => {
    setNotice(null);
    try {
      await createRequest({
        variables: {
          postId: post._id,
          offeredPostId: post.listingType === "SWAP" ? offeredPostId || null : null,
          message: "",
        },
      });
      setNotice({ variant: "success", text: "Đã gửi yêu cầu, chờ người đăng phản hồi." });
    } catch (err) {
      setNotice({ variant: "danger", text: err.message });
    }
  };

  return (
    <Card className="h-100">
      {post.images && post.images.length > 0 ? (
        <Card.Img
          variant="top"
          src={post.images[0]}
          alt={post.title}
          style={{ height: 180, objectFit: "cover" }}
        />
      ) : (
        <div
          className="d-flex align-items-center justify-content-center bg-light text-muted"
          style={{ height: 180 }}
        >
          Chưa có ảnh
        </div>
      )}
      <Card.Body className="d-flex flex-column">
        <div className="mb-2">
          <Badge variant={TYPE_BADGE[post.listingType] || "secondary"} className="mr-1">
            {listingTypeLabel(post.listingType)}
          </Badge>
          <Badge variant="light">{categoryName(post.category)}</Badge>
        </div>
        <Card.Title style={{ fontSize: "1.05rem" }}>{post.title}</Card.Title>
        <Card.Text className="text-muted" style={{ fontSize: "0.9rem" }}>
          {post.description?.slice(0, 110)}
          {post.description?.length > 110 ? "..." : ""}
        </Card.Text>
        <div className="mt-auto">
          <p className="mb-1">
            <strong>
              {post.listingType === "GIVE"
                ? "Miễn phí"
                : `${Number(post.price || 0).toLocaleString("vi-VN")} đ`}
            </strong>{" "}
            <span className="text-muted">· {conditionLabel(post.condition)}</span>
          </p>
          <p className="text-muted mb-2" style={{ fontSize: "0.85rem" }}>
            {post.ownerName ? `Người đăng: ${post.ownerName}` : ""}
            {post.location ? ` · ${post.location}` : ""}
          </p>
          {notice && (
            <Alert variant={notice.variant} className="py-2">
              {notice.text}
            </Alert>
          )}
          {canRequest && (
            <>
              {post.listingType === "SWAP" &&
                (myPosts.length > 0 ? (
                  <Form.Control
                    as="select"
                    size="sm"
                    className="mb-2"
                    value={offeredPostId}
                    onChange={(e) => setOfferedPostId(e.target.value)}
                  >
                    <option value="">-- Chọn món bạn mang ra đổi --</option>
                    {myPosts.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.title}
                      </option>
                    ))}
                  </Form.Control>
                ) : (
                  <p className="text-muted" style={{ fontSize: "0.85rem" }}>
                    Bạn cần có bài đăng của mình để mang ra trao đổi.{" "}
                    <Link to="/create-post">Đăng bài</Link>
                  </p>
                ))}
              <Button
                variant="dark"
                size="sm"
                block
                disabled={
                  loading ||
                  (post.listingType === "SWAP" && (!offeredPostId || myPosts.length === 0))
                }
                onClick={sendRequest}
              >
                {post.listingType === "GIVE" ? "Gửi yêu cầu nhận" : "Gửi yêu cầu trao đổi"}
              </Button>
            </>
          )}
          {isOwner && <p className="text-muted mb-0" style={{ fontSize: "0.85rem" }}>Bài đăng của bạn</p>}
        </div>
      </Card.Body>
    </Card>
  );
};

const PostsScreen = () => {
  const { userInfo } = useSelector((state) => state.userLogin);
  const [keyword, setKeyword] = useState("");
  const [category, setCategory] = useState("");
  const [listingType, setListingType] = useState("");

  const { data, loading, error } = useQuery(BROWSE_QUERY, {
    variables: {
      keyword: keyword || null,
      category: category === "" ? null : Number(category),
      listingType: listingType || null,
    },
    fetchPolicy: "cache-and-network",
  });

  const { data: myData } = useQuery(MY_LISTINGS_QUERY, { skip: !userInfo });

  const posts = data?.browsePosts || [];
  const myPosts = (myData?.myListings || []).filter((p) => p.status === "AVAILABLE" || p.status === "active");

  return (
    <>
      <h1>Bài đăng tái sử dụng</h1>
      <Row className="mb-3">
        <Col md={5}>
          <Form.Control
            type="text"
            placeholder="Tìm theo tiêu đề..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
          />
        </Col>
        <Col md={3}>
          <Form.Control
            as="select"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="">Tất cả danh mục</option>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Form.Control>
        </Col>
        <Col md={2}>
          <Form.Control
            as="select"
            value={listingType}
            onChange={(e) => setListingType(e.target.value)}
          >
            <option value="">Tất cả hình thức</option>
            <option value="GIVE">Tặng</option>
            <option value="SWAP">Trao đổi</option>
            <option value="SELL">Bán</option>
          </Form.Control>
        </Col>
        <Col md={2}>
          {userInfo ? (
            <Link to="/create-post" className="btn btn-dark btn-block">
              + Đăng bài
            </Link>
          ) : (
            <Link to="/login" className="btn btn-outline-dark btn-block">
              Đăng nhập để đăng bài
            </Link>
          )}
        </Col>
      </Row>

      {loading && !data ? (
        <div className="text-center py-5">
          <Spinner animation="border" />
        </div>
      ) : error ? (
        <Alert variant="danger">Không tải được danh sách bài đăng: {error.message}</Alert>
      ) : posts.length === 0 ? (
        <Alert variant="info">
          Chưa có bài đăng nào phù hợp. Hãy là người đầu tiên{" "}
          <Link to="/create-post">đăng bài</Link>!
        </Alert>
      ) : (
        <Row>
          {posts.map((post) => (
            <Col key={post._id} sm={12} md={6} lg={4} className="mb-4">
              <PostCard post={post} userInfo={userInfo} myPosts={myPosts} />
            </Col>
          ))}
        </Row>
      )}
    </>
  );
};

export default PostsScreen;
