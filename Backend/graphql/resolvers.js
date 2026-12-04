// Apollo-style resolvers (parent, args, context). All business logic lives in
// Backend/services/*; these functions only guard auth and delegate.
// Context shape: { req, user, loaders } — `user` is the Mongoose user
// document attached by the existing `verify` middleware (or null).

import { requireAuth, requireAdmin } from '../services/helpers.js';
import * as userService from '../services/userService.js';
import * as productService from '../services/productService.js';
import * as categoryService from '../services/categoryService.js';
import * as applicationService from '../services/applicationService.js';
import * as cartService from '../services/cartService.js';
import * as orderService from '../services/orderService.js';
import * as reviewService from '../services/reviewService.js';
import * as dashboardService from '../services/dashboardService.js';
import * as reuseStatsService from '../services/reuseStatsService.js';
import * as postService from '../services/postService.js';

const idOf = (ref) => {
  if (!ref) return null;
  return String(ref._id || ref);
};

const loadRef = (loader, ref) => {
  const id = idOf(ref);
  return id ? loader.load(id) : null;
};

const iso = (value) => (value ? new Date(value).toISOString() : null);

const dateFields = {
  createdAt: (parent) => iso(parent.createdAt),
  updatedAt: (parent) => iso(parent.updatedAt),
};

const resolvers = {
  Query: {
    products: (_parent, args) => productService.listProducts(args),
    product: (_parent, { id }) => productService.getProduct(id),
    searchProducts: (_parent, { term, page, limit }) =>
      productService.searchProducts(term, { page, limit }),
    productsByCategory: (_parent, { categoryId, page, limit }) =>
      productService.productsByCategory(categoryId, { page, limit }),
    categories: () => categoryService.listCategories(),
    subCategories: (_parent, { categoryId }) =>
      categoryService.listSubCategories(categoryId),
    brands: () => productService.listBrands(),

    me: (_parent, _args, context) => requireAuth(context),
    users: (_parent, _args, context) => {
      requireAdmin(context);
      return userService.listUsers();
    },
    userById: (_parent, { id }, context) => {
      requireAdmin(context);
      return userService.getUserById(id);
    },

    myApplications: (_parent, _args, context) =>
      applicationService.myApplications(requireAuth(context)),
    applications: (_parent, _args, context) => {
      requireAdmin(context);
      return applicationService.listApplications();
    },
    applicationById: (_parent, { id }, context) =>
      applicationService.applicationById(requireAuth(context), id),

    myCart: (_parent, _args, context) =>
      cartService.getMyCart(requireAuth(context)),
    myOrders: (_parent, _args, context) =>
      orderService.myOrders(requireAuth(context)),
    orderById: (_parent, { id }, context) =>
      orderService.orderById(requireAuth(context), id),
    orders: (_parent, _args, context) => {
      requireAdmin(context);
      return orderService.listOrders();
    },

    productReviews: (_parent, { productId }) =>
      reviewService.productReviews(productId),
    dashboardStats: (_parent, _args, context) => {
      requireAdmin(context);
      return dashboardService.dashboardStats();
    },

    // ReUseHub dashboards (data ported from the retired REST /api/stats/*)
    myStats: (_parent, _args, context) =>
      reuseStatsService.myStats(requireAuth(context)),
    myListings: (_parent, { limit }, context) =>
      reuseStatsService.myListings(requireAuth(context), limit),
    myBookmarks: (_parent, _args, context) =>
      reuseStatsService.myBookmarks(requireAuth(context)),
    adminStats: (_parent, _args, context) => {
      requireAdmin(context);
      return reuseStatsService.adminStats();
    },
    sustainabilityStats: () => reuseStatsService.sustainabilityStats(),

    // ReUseHub posts + exchange requests
    browsePosts: (_parent, args) => postService.browsePosts(args),
    adminPosts: (_parent, args, context) => {
      requireAdmin(context);
      return postService.adminPosts(args);
    },
    postById: (_parent, { id }, context) => postService.postById(id, context.user),
    exchangeRequests: (_parent, args, context) =>
      postService.listExchangeRequests(args, requireAuth(context)),
  },

  Mutation: {
    register: (_parent, args) => userService.registerUser(args),
    login: (_parent, args) => userService.loginUser(args),
    updateProfile: (_parent, { input }, context) =>
      userService.updateProfile(requireAuth(context), input),
    updateUser: (_parent, { id, input }, context) => {
      requireAdmin(context);
      return userService.updateUserByAdmin(id, input);
    },
    deleteUser: (_parent, { id }, context) => {
      requireAdmin(context);
      return userService.deleteUserByAdmin(id);
    },

    createPost: (_parent, { input }, context) =>
      postService.createPost(input, requireAuth(context)),
    updatePost: (_parent, { id, input }, context) =>
      postService.updatePost(id, input, requireAuth(context)),
    deletePost: (_parent, { id }, context) =>
      postService.deletePost(id, requireAuth(context)),
    moderatePost: (_parent, { id, action }, context) => {
      requireAdmin(context);
      return postService.moderatePost(id, action);
    },
    clearPostReports: (_parent, { id }, context) => {
      requireAdmin(context);
      return postService.clearPostReports(id);
    },
    createExchangeRequest: (_parent, args, context) =>
      postService.createExchangeRequest(args, requireAuth(context)),
    respondExchangeRequest: (_parent, { id, action }, context) =>
      postService.respondExchangeRequest(id, action, requireAuth(context)),

    createProduct: (_parent, { input }, context) =>
      productService.createProduct(requireAuth(context), input),
    updateProduct: (_parent, { id, input }, context) =>
      productService.updateProduct(requireAuth(context), id, input),
    deleteProduct: (_parent, { id }, context) =>
      productService.deleteProduct(requireAuth(context), id),

    createCategory: (_parent, { name }, context) => {
      requireAdmin(context);
      return categoryService.createCategory({ name });
    },
    updateCategory: (_parent, { id, name }, context) => {
      requireAdmin(context);
      return categoryService.updateCategory(id, { name });
    },
    deleteCategory: (_parent, { id }, context) => {
      requireAdmin(context);
      return categoryService.deleteCategory(id);
    },
    createSubCategory: (_parent, { name, categoryId }, context) => {
      requireAdmin(context);
      return categoryService.createSubCategory({ name, categoryId });
    },
    updateSubCategory: (_parent, { id, name, categoryId }, context) => {
      requireAdmin(context);
      return categoryService.updateSubCategory(id, { name, categoryId });
    },
    deleteSubCategory: (_parent, { id }, context) => {
      requireAdmin(context);
      return categoryService.deleteSubCategory(id);
    },

    createApplication: (_parent, { productId, questions }, context) =>
      applicationService.createApplication(requireAuth(context), {
        productId,
        questions,
      }),
    updateApplicationReturned: (_parent, { id }, context) => {
      requireAdmin(context);
      return applicationService.updateApplicationReturned(id);
    },

    addToCart: (_parent, { productId, qty }, context) =>
      cartService.addToCart(requireAuth(context), { productId, qty }),
    updateCartItem: (_parent, { productId, qty }, context) =>
      cartService.updateCartItem(requireAuth(context), { productId, qty }),
    removeFromCart: (_parent, { productId }, context) =>
      cartService.removeFromCart(requireAuth(context), { productId }),
    clearCart: (_parent, _args, context) =>
      cartService.clearCart(requireAuth(context)),

    createOrder: (_parent, _args, context) =>
      orderService.createOrder(requireAuth(context)),
    updateOrderStatus: (_parent, { id, status }, context) =>
      orderService.updateOrderStatus(requireAuth(context), id, status),

    createReview: (_parent, { productId, rating, comment }, context) =>
      reviewService.createReview(requireAuth(context), {
        productId,
        rating,
        comment,
      }),
    updateReview: (_parent, { id, rating, comment }, context) =>
      reviewService.updateReview(requireAuth(context), id, { rating, comment }),
  },

  // ---- field resolvers (refs resolved through per-request DataLoaders) ----

  User: { ...dateFields },
  Category: { ...dateFields },
  Brand: { ...dateFields },

  SubCategory: {
    ...dateFields,
    category: (parent, _args, { loaders }) =>
      loadRef(loaders.categoryById, parent.category),
  },

  Product: {
    ...dateFields,
    user: (parent, _args, { loaders }) =>
      loadRef(loaders.userById, parent.user),
    brand: (parent, _args, { loaders }) =>
      loadRef(loaders.brandById, parent.brand),
    category: (parent, _args, { loaders }) =>
      loadRef(loaders.categoryById, parent.category),
    subcategory: (parent, _args, { loaders }) =>
      loadRef(loaders.subCategoryById, parent.subcategory),
    rating: async (parent) => {
      if (typeof parent.rating === 'number') return parent.rating;
      const summary = await reviewService.ratingSummary(parent._id);
      return summary.rating;
    },
    numReviews: async (parent) => {
      if (typeof parent.numReviews === 'number') return parent.numReviews;
      const summary = await reviewService.ratingSummary(parent._id);
      return summary.numReviews;
    },
  },

  Application: {
    ...dateFields,
    returnedAt: (parent) => iso(parent.returnedAt),
    user: (parent, _args, { loaders }) =>
      loadRef(loaders.userById, parent.user),
    product: (parent, _args, { loaders }) =>
      loadRef(loaders.productById, parent.product),
  },

  Cart: {
    ...dateFields,
    user: (parent, _args, { loaders }) =>
      loadRef(loaders.userById, parent.user),
  },

  CartItem: {
    product: (parent, _args, { loaders }) =>
      loadRef(loaders.productById, parent.product),
  },

  Order: {
    ...dateFields,
    user: (parent, _args, { loaders }) =>
      loadRef(loaders.userById, parent.user),
  },

  OrderItem: {
    product: (parent, _args, { loaders }) =>
      loadRef(loaders.productById, parent.product),
  },

  Review: {
    ...dateFields,
    user: (parent, _args, { loaders }) =>
      loadRef(loaders.userById, parent.user),
    product: (parent, _args, { loaders }) =>
      loadRef(loaders.productById, parent.product),
  },
};

export default resolvers;
