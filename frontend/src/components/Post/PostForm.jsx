import React, { useState } from "react";
import { Alert, Button, Form } from "react-bootstrap";
import { gql, useMutation } from "@apollo/client";
import { CATEGORIES } from "../../lib/categories";

// Form đăng bài ReUseHub dùng chung cho user (/create-post) và admin
// (Admin Console). Bài của user gửi xong ở trạng thái chờ kiểm duyệt,
// bài của admin được duyệt ngay — server quyết định, form chỉ hiển thị.

export const CREATE_POST_MUTATION = gql`
  mutation CreatePost($input: PostInput!) {
    createPost(input: $input) {
      _id
      title
      moderationStatus
      status
    }
  }
`;

export const CONDITION_OPTIONS = [
  { value: "NEW", label: "Mới" },
  { value: "LIKE_NEW", label: "Như mới" },
  { value: "GOOD", label: "Còn tốt" },
  { value: "FAIR", label: "Khá" },
  { value: "NEEDS_REPAIR", label: "Cần sửa chữa" },
];

const PostForm = ({ onSuccess }) => {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState(10);
  const [listingType, setListingType] = useState("SELL");
  const [price, setPrice] = useState("");
  const [condition, setCondition] = useState("GOOD");
  const [location, setLocation] = useState("");
  const [contact, setContact] = useState("");
  const [imagesText, setImagesText] = useState("");
  const [error, setError] = useState("");

  const [createPost, { loading }] = useMutation(CREATE_POST_MUTATION);

  const submitHandler = async (e) => {
    e.preventDefault();
    setError("");
    const images = imagesText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    try {
      const { data } = await createPost({
        variables: {
          input: {
            title: title.trim(),
            description: description.trim(),
            category: Number(category),
            listingType,
            price: listingType === "GIVE" ? 0 : Number(price || 0),
            condition,
            images,
            location: location.trim(),
            contact: contact.trim(),
          },
        },
      });
      if (onSuccess) onSuccess(data.createPost);
    } catch (err) {
      setError(err.message || "Đăng bài thất bại, thử lại sau.");
    }
  };

  const firstImage = imagesText.split("\n").map((s) => s.trim()).filter(Boolean)[0];

  return (
    <Form onSubmit={submitHandler}>
      {error && <Alert variant="danger">{error}</Alert>}

      <Form.Group controlId="post-title">
        <Form.Label>Tiêu đề *</Form.Label>
        <Form.Control
          type="text"
          placeholder="Ví dụ: Xe đạp cũ còn tốt"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />
      </Form.Group>

      <Form.Group controlId="post-description">
        <Form.Label>Mô tả *</Form.Label>
        <Form.Control
          as="textarea"
          rows={4}
          placeholder="Mô tả tình trạng, lý do tặng/bán, ghi chú khi nhận đồ..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          required
        />
      </Form.Group>

      <Form.Row>
        <Form.Group controlId="post-category" className="col-md-6">
          <Form.Label>Danh mục *</Form.Label>
          <Form.Control
            as="select"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Form.Control>
        </Form.Group>

        <Form.Group controlId="post-type" className="col-md-6">
          <Form.Label>Hình thức</Form.Label>
          <Form.Control
            as="select"
            value={listingType}
            onChange={(e) => setListingType(e.target.value)}
          >
            <option value="SELL">Bán</option>
            <option value="GIVE">Tặng miễn phí</option>
            <option value="SWAP">Trao đổi</option>
          </Form.Control>
        </Form.Group>
      </Form.Row>

      <Form.Row>
        <Form.Group controlId="post-price" className="col-md-6">
          <Form.Label>Giá (VNĐ)</Form.Label>
          <Form.Control
            type="number"
            min="0"
            placeholder="0"
            value={listingType === "GIVE" ? 0 : price}
            onChange={(e) => setPrice(e.target.value)}
            disabled={listingType === "GIVE"}
          />
          {listingType === "GIVE" && (
            <Form.Text className="text-muted">Bài tặng miễn phí luôn có giá 0.</Form.Text>
          )}
          {listingType === "SWAP" && (
            <Form.Text className="text-muted">Giá chỉ để tham khảo giá trị món đồ.</Form.Text>
          )}
        </Form.Group>

        <Form.Group controlId="post-condition" className="col-md-6">
          <Form.Label>Tình trạng</Form.Label>
          <Form.Control
            as="select"
            value={condition}
            onChange={(e) => setCondition(e.target.value)}
          >
            {CONDITION_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Form.Control>
        </Form.Group>
      </Form.Row>

      <Form.Row>
        <Form.Group controlId="post-location" className="col-md-6">
          <Form.Label>Khu vực</Form.Label>
          <Form.Control
            type="text"
            placeholder="Ví dụ: Quận 1, TP.HCM"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          />
        </Form.Group>

        <Form.Group controlId="post-contact" className="col-md-6">
          <Form.Label>Liên hệ</Form.Label>
          <Form.Control
            type="text"
            placeholder="Số điện thoại / Zalo / email"
            value={contact}
            onChange={(e) => setContact(e.target.value)}
          />
        </Form.Group>
      </Form.Row>

      <Form.Group controlId="post-images">
        <Form.Label>Ảnh (mỗi dòng một đường link ảnh)</Form.Label>
        <Form.Control
          as="textarea"
          rows={3}
          placeholder={"https://...\nhttps://..."}
          value={imagesText}
          onChange={(e) => setImagesText(e.target.value)}
        />
        {firstImage && (
          <div className="mt-2">
            <img
              src={firstImage}
              alt="Xem trước ảnh đầu tiên"
              style={{ maxWidth: 220, borderRadius: 8 }}
            />
          </div>
        )}
      </Form.Group>

      <Button type="submit" variant="dark" disabled={loading} block>
        {loading ? "Đang đăng..." : "Đăng bài"}
      </Button>
    </Form>
  );
};

export default PostForm;
