// Apollo Server 4 type definitions for the booted (Lost&Found-style) app.
// Field names are the NEW canonical names for the Apollo frontend rewrite:
//   queries:   products, product, searchProducts, productsByCategory,
//              categories, subCategories, brands, me, users, userById,
//              myApplications, applications, applicationById,
//              myCart, myOrders, orderById, orders, productReviews,
//              dashboardStats, myStats, myListings, myBookmarks,
//              adminStats, sustainabilityStats
//   mutations: register, login, updateProfile, updateUser, deleteUser,
//              createProduct, updateProduct, deleteProduct,
//              createCategory, updateCategory, deleteCategory,
//              createSubCategory, updateSubCategory, deleteSubCategory,
//              createApplication, updateApplicationReturned,
//              addToCart, updateCartItem, removeFromCart, clearCart,
//              createOrder, updateOrderStatus, createReview, updateReview
// (Old express-graphql root fields getProducts/authUser/... are gone.)

const typeDefs = `#graphql
  type User {
    _id: ID!
    name: String!
    phoneNo: String
    email: String!
    isAdmin: Boolean!
    createdAt: String
    updatedAt: String
  }

  type AuthPayload {
    _id: ID!
    name: String!
    phoneNo: String
    email: String!
    isAdmin: Boolean!
    token: String!
  }

  type Category {
    _id: ID!
    name: String!
    createdAt: String
    updatedAt: String
  }

  type SubCategory {
    _id: ID!
    name: String!
    category: Category
    createdAt: String
    updatedAt: String
  }

  type Brand {
    _id: ID!
    name: String!
    createdAt: String
    updatedAt: String
  }

  type Question {
    _id: ID
    question: String
    ans: String
    type: String
  }

  type Location {
    type: String
    coordinates: [Float!]
  }

  type Product {
    _id: ID!
    name: String!
    image: String
    description: String
    user: User
    brand: Brand
    category: Category
    subcategory: SubCategory
    questions: [Question!]!
    location: Location
    rating: Float
    numReviews: Int
    createdAt: String
    updatedAt: String
  }

  type ProductsPage {
    items: [Product!]!
    total: Int!
    page: Int!
    pages: Int!
  }

  type Application {
    _id: ID!
    user: User
    product: Product
    isReturned: Boolean!
    returnedAt: String
    questions: [Question!]!
    createdAt: String
    updatedAt: String
  }

  type CartItem {
    product: Product
    qty: Int!
  }

  type Cart {
    _id: ID
    user: User
    items: [CartItem!]!
    createdAt: String
    updatedAt: String
  }

  enum OrderStatus {
    PENDING
    CONFIRMED
    COMPLETED
    CANCELLED
  }

  type OrderItem {
    product: Product
    qty: Int!
    name: String
    image: String
  }

  type Order {
    _id: ID!
    user: User
    items: [OrderItem!]!
    status: OrderStatus!
    createdAt: String
    updatedAt: String
  }

  type Review {
    _id: ID!
    product: Product
    user: User
    rating: Float!
    comment: String
    createdAt: String
    updatedAt: String
  }

  type DashboardStats {
    users: Int!
    products: Int!
    categories: Int!
    subCategories: Int!
    applications: Int!
    orders: Int!
    reviews: Int!
    pendingOrders: Int!
  }

  type Response {
    msg: String!
  }

  # ---- ReUseHub dashboards (ported from the retired REST /api/stats/*) ----

  type ListingPost {
    _id: ID!
    title: String!
    description: String
    listingType: String
    price: Float
    status: String
    category: Int
    condition: String
    images: [String!]
    location: String
    moderationStatus: String
    isAvailable: Boolean
    views: Int
    reportsCount: Int
    ownerId: ID
    ownerName: String
    createdAt: String
    updatedAt: String
  }

  input PostInput {
    title: String!
    description: String!
    category: Int!
    listingType: String
    price: Float
    condition: String
    images: [String!]
    location: String
    contact: String
  }

  input PostUpdateInput {
    title: String
    description: String
    category: Int
    listingType: String
    price: Float
    condition: String
    images: [String!]
    location: String
    contact: String
  }

  type ExchangeRequest {
    _id: ID!
    type: String
    status: String
    message: String
    senderId: ID
    senderName: String
    receiverId: ID
    receiverName: String
    postId: ID
    postTitle: String
    offeredPostId: ID
    offeredPostTitle: String
    createdAt: String
  }

  type Bookmark {
    _id: ID!
    post: ListingPost
  }

  type MyStats {
    myListings: Int!
    activeListings: Int!
    completedTransactions: Int!
    pendingRequests: Int!
    wishlistCount: Int!
  }

  type ListingDistribution {
    GIVE: Int!
    SWAP: Int!
    SELL: Int!
  }

  type CategoryCount {
    category: Int
    count: Int!
  }

  type MonthlyCount {
    month: String!
    count: Int!
  }

  type StatsRecentUser {
    _id: ID!
    username: String
    role: String
    createdAt: String
  }

  type StatsRecentPost {
    _id: ID!
    title: String
    listingType: String
    status: String
    createdAt: String
  }

  type StatsReportedPost {
    _id: ID!
    title: String
    reportsCount: Int!
    createdAt: String
  }

  type StatusCounts {
    available: Int!
    reserved: Int!
    completed: Int!
    hidden: Int!
    pending: Int!
  }

  type RecentActivities {
    newUsers: [StatsRecentUser!]!
    newPosts: [StatsRecentPost!]!
    reports: [StatsReportedPost!]!
  }

  type AdminStats {
    totalUsers: Int!
    totalProducts: Int!
    availableProducts: Int!
    completedTransactions: Int!
    pendingRequests: Int!
    reportedProducts: Int!
    statusCounts: StatusCounts!
    listingDistribution: ListingDistribution!
    popularCategories: [CategoryCount!]!
    userGrowth: [MonthlyCount!]!
    productListings: [MonthlyCount!]!
    recentActivities: RecentActivities!
  }

  type SustainabilityStats {
    totalReusedItems: Int!
    totalGivenItems: Int!
    totalExchangedItems: Int!
    totalParticipants: Int!
    topReusedCategories: [CategoryCount!]!
    reuseTrend: [MonthlyCount!]!
  }

  input QuestionInput {
    question: String!
    ans: String
    type: String!
  }

  input LocationInput {
    type: String
    coordinates: [Float!]
  }

  input ProductInput {
    name: String!
    image: String!
    description: String!
    brand: String
    brandId: ID
    categoryId: ID
    subCategoryId: ID
    questions: [QuestionInput!]
    location: LocationInput
  }

  input UpdateProductInput {
    name: String
    image: String
    description: String
    brand: String
    brandId: ID
    categoryId: ID
    subCategoryId: ID
    questions: [QuestionInput!]
    location: LocationInput
  }

  input UpdateProfileInput {
    name: String
    email: String
    phoneNo: String
    password: String
  }

  input UpdateUserInput {
    name: String
    email: String
    phoneNo: String
    password: String
    isAdmin: Boolean
  }

  type Query {
    products(
      page: Int
      limit: Int
      categoryId: ID
      subCategoryId: ID
    ): ProductsPage!
    product(id: ID!): Product
    searchProducts(term: String!, page: Int, limit: Int): ProductsPage!
    productsByCategory(
      categoryId: ID!
      page: Int
      limit: Int
    ): ProductsPage!
    categories: [Category!]!
    subCategories(categoryId: ID): [SubCategory!]!
    brands: [Brand!]!
    me: User
    users: [User!]!
    userById(id: ID!): User
    myApplications: [Application!]!
    applications: [Application!]!
    applicationById(id: ID!): Application
    myCart: Cart
    myOrders: [Order!]!
    orderById(id: ID!): Order
    orders: [Order!]!
    productReviews(productId: ID!): [Review!]!
    dashboardStats: DashboardStats!
    myStats: MyStats!
    myListings(limit: Int): [ListingPost!]!
    myBookmarks: [Bookmark!]!
    adminStats: AdminStats!
    sustainabilityStats: SustainabilityStats!
    browsePosts(
      keyword: String
      category: Int
      listingType: String
      limit: Int
    ): [ListingPost!]!
    adminPosts(
      keyword: String
      status: String
      moderationStatus: String
      listingType: String
      limit: Int
    ): [ListingPost!]!
    postById(id: ID!): ListingPost
    exchangeRequests(scope: String, status: String): [ExchangeRequest!]!
  }

  type Mutation {
    register(
      name: String!
      email: String!
      password: String!
      phoneNo: String!
    ): AuthPayload!
    login(email: String!, password: String!): AuthPayload!
    updateProfile(input: UpdateProfileInput!): AuthPayload!
    updateUser(id: ID!, input: UpdateUserInput!): User!
    deleteUser(id: ID!): Response!

    createPost(input: PostInput!): ListingPost!
    updatePost(id: ID!, input: PostUpdateInput!): ListingPost!
    deletePost(id: ID!): Response!
    moderatePost(id: ID!, action: String!): ListingPost!
    clearPostReports(id: ID!): ListingPost!
    createExchangeRequest(
      postId: ID!
      offeredPostId: ID
      message: String
    ): ExchangeRequest!
    respondExchangeRequest(id: ID!, action: String!): ExchangeRequest!

    createProduct(input: ProductInput!): Product!
    updateProduct(id: ID!, input: UpdateProductInput!): Product!
    deleteProduct(id: ID!): Response!

    createCategory(name: String!): Category!
    updateCategory(id: ID!, name: String!): Category!
    deleteCategory(id: ID!): Response!

    createSubCategory(name: String!, categoryId: ID!): SubCategory!
    updateSubCategory(
      id: ID!
      name: String
      categoryId: ID
    ): SubCategory!
    deleteSubCategory(id: ID!): Response!

    createApplication(
      productId: ID!
      questions: [QuestionInput!]
    ): Application!
    updateApplicationReturned(id: ID!): Application!

    addToCart(productId: ID!, qty: Int): Cart!
    updateCartItem(productId: ID!, qty: Int!): Cart!
    removeFromCart(productId: ID!): Cart!
    clearCart: Cart!

    createOrder: Order!
    updateOrderStatus(id: ID!, status: OrderStatus!): Order!

    createReview(productId: ID!, rating: Float!, comment: String): Review!
    updateReview(id: ID!, rating: Float, comment: String): Review!
  }
`;

export default typeDefs;
