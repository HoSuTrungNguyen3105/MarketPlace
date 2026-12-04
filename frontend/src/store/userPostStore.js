import { create } from "zustand";
import { axiosInstance } from "../lib/axios";
import toast from "react-hot-toast";

// Dữ liệu tham chiếu tĩnh (không phải dữ liệu nghiệp vụ):
// - Danh mục: backend validate category là số 1..20 và hiện chưa có API danh mục,
//   nên frontend giữ danh sách tên tương ứng. 5 mục đầu giữ nguyên như trước,
//   bổ sung thêm cho đủ các nhóm đồ tái sử dụng phổ biến.
// - Tỉnh/thành: danh sách tham chiếu cho form đăng ký/profile.
export const CATEGORIES = [
  { id: 1, name: "Điện tử" },
  { id: 2, name: "Quần áo" },
  { id: 3, name: "Thực phẩm" },
  { id: 4, name: "Sách vở" },
  { id: 5, name: "Đồ gia dụng" },
  { id: 6, name: "Nội thất" },
  { id: 7, name: "Xe cộ" },
  { id: 8, name: "Đồ chơi & Mẹ bé" },
  { id: 9, name: "Thể thao & Dã ngoại" },
  { id: 10, name: "Khác" },
];

export const PROVINCES = [
  { id: 1, name: "Hà Nội" },
  { id: 2, name: "TP.HCM" },
  { id: 3, name: "Đà Nẵng" },
  { id: 4, name: "Cần Thơ" },
  { id: 5, name: "Hải Phòng" },
  { id: 6, name: "Bình Dương" },
  { id: 7, name: "Đồng Nai" },
  { id: 8, name: "Khánh Hòa" },
  { id: 9, name: "Lâm Đồng" },
  { id: 10, name: "Nghệ An" },
];

const errorMessage = (error, fallback) =>
  error.response?.data?.message || fallback;

export const usePostStore = create((set, get) => ({
  posts: [],
  post: null,
  provinces: [],
  isCreating: false,
  createPostError: null,
  createPostSuccess: false,
  errorMessages: [],
  approvedPosts: [],
  pendingPosts: [],
  categories: [],
  isLoading: false,
  loading: false,
  error: null,
  pagination: null,
  filters: {},

  // Tạo bài đăng qua API thật: POST /api/post/posts
  createPost: async (postData) => {
    set({ isCreating: true, errorMessages: [], createPostError: null });
    try {
      const payload = {
        title: postData.title,
        description: postData.description,
        category: Number(postData.category),
        listingType: postData.listingType || "SELL",
        price:
          postData.listingType === "GIVE" ? 0 : Number(postData.price) || 0,
        location: postData.location,
        contact: postData.contact,
        images: Array.isArray(postData.images) ? postData.images : [],
        condition: postData.condition || "GOOD",
        customFields: postData.customFields || {},
      };
      const res = await axiosInstance.post("/post/posts", payload);
      set((state) => ({
        posts: [res.data.post, ...state.posts],
        createPostSuccess: true,
        isCreating: false,
      }));
      toast.success("Bài đăng đã được tạo thành công!");
      return res.data.post;
    } catch (error) {
      const msg = errorMessage(error, "Lỗi khi tạo bài đăng");
      set({
        isCreating: false,
        createPostSuccess: false,
        createPostError: msg,
        errorMessages: [msg],
      });
      toast.error(msg);
      return false;
    }
  },

  resetCreatePostSuccess: () => set({ createPostSuccess: false }),

  // Lấy bài viết theo ID: GET /api/post/:id (server tăng view)
  getPostById: async (id) => {
    set({ isLoading: true, error: null });
    try {
      const res = await axiosInstance.get(`/post/${id}`);
      set({ post: res.data.data, isLoading: false });
      return res.data.data;
    } catch (error) {
      set({
        error: errorMessage(error, "Error loading post"),
        post: null,
        isLoading: false,
      });
      return null;
    }
  },

  getPostByIdwithoutUser: async (id) => {
    set({ isLoading: true, error: null });
    try {
      const res = await axiosInstance.get(`/post/${id}/public`);
      set({ post: res.data.data, isLoading: false });
      return res.data.data;
    } catch (error) {
      set({
        error: errorMessage(error, "Error loading post"),
        post: null,
        isLoading: false,
      });
      return null;
    }
  },

  // Danh mục là dữ liệu tham chiếu tĩnh (xem CATEGORIES ở đầu file)
  fetchCategories: async () => {
    set({ categories: CATEGORIES, loading: false, error: null });
  },

  // Danh sách bài đăng từ API thật, filter/search/sort/phân trang phía server:
  // GET /api/post/allProducts?q=&category=&listingType=&condition=&location=&sort=&page=&limit=
  fetchPosts: async (params = {}) => {
    set({ isLoading: true, error: null, filters: params });
    try {
      const res = await axiosInstance.get("/post/allProducts", { params });
      set({
        posts: res.data.data || [],
        pagination: res.data.pagination || null,
        isLoading: false,
      });
      return res.data;
    } catch (error) {
      set({
        error: errorMessage(error, "Có lỗi xảy ra khi tải bài đăng"),
        isLoading: false,
      });
      return null;
    }
  },

  fetchPostSearch: async (params = {}) => {
    return get().fetchPosts(params);
  },

  // Xoá bài đăng: DELETE /api/post/:id (server kiểm tra chủ sở hữu)
  deletePost: async (postId) => {
    try {
      await axiosInstance.delete(`/post/${postId}`);
      set((state) => ({
        posts: state.posts.filter((post) => post._id !== postId),
      }));
      toast.success("Bài đăng đã được xóa!");
    } catch (error) {
      toast.error(errorMessage(error, "Lỗi khi xóa bài đăng"));
      throw error;
    }
  },

  // Cập nhật bài đăng: PUT /api/post/:id (server kiểm tra chủ sở hữu)
  updatePost: async (updatedPost) => {
    set({ isLoading: true, error: null });
    try {
      const res = await axiosInstance.put(
        `/post/${updatedPost._id}`,
        updatedPost
      );
      set((state) => ({
        posts: state.posts.map((post) =>
          post._id === updatedPost._id ? res.data.data : post
        ),
        post: res.data.data,
        isLoading: false,
      }));
      toast.success("Bài viết đã được cập nhật thành công!");
      return res.data.data;
    } catch (error) {
      const msg = errorMessage(error, "Có lỗi xảy ra khi cập nhật bài viết.");
      set({ error: msg, isLoading: false });
      toast.error(msg);
      return null;
    }
  },

  // Bài chờ duyệt / đã duyệt theo moderationStatus ở server
  fetchPendingPosts: async () => {
    set({ isLoading: true });
    try {
      const res = await axiosInstance.get("/post/allProducts", {
        params: { moderationStatus: "pending", limit: 100 },
      });
      set({ pendingPosts: res.data.data || [], isLoading: false });
    } catch (error) {
      console.error("Error fetching pending posts:", error);
      set({ isLoading: false });
    }
  },

  fetchApprovedPosts: async () => {
    set({ isLoading: true, error: null });
    try {
      const res = await axiosInstance.get("/post/allProducts", {
        params: { moderationStatus: "approved", limit: 100 },
      });
      set({ approvedPosts: res.data.data || [], isLoading: false });
    } catch (error) {
      set({
        error: errorMessage(error, "Error fetching approved posts"),
        isLoading: false,
      });
    }
  },

  // Tỉnh/thành là dữ liệu tham chiếu tĩnh
  fetchProvinces: async () => {
    set({ provinces: PROVINCES, isLoading: false, error: null });
  },

  getProvinceNameById: (id) => {
    return (
      get().provinces.find((p) => p.id === Number(id))?.name ||
      "Không có địa điểm"
    );
  },

  // Báo cáo bài viết: POST /api/post/report/:postId
  reportPost: async (postId, userId) => {
    set({ isLoading: true, error: null });
    try {
      await axiosInstance.post(`/post/report/${postId}`, { userId });
      set({ isLoading: false });
      toast.success("Báo cáo thành công!");
      return true;
    } catch (error) {
      const msg = errorMessage(error, "Có lỗi xảy ra khi báo cáo.");
      set({ isLoading: false, error: msg });
      toast.error(msg);
      return false;
    }
  },
}));
