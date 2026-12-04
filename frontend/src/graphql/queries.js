import { gql } from '@apollo/client'

export const PRODUCT_FIELDS = gql`
  fragment ProductFields on Product {
    _id
    name
    image
    description
    user {
      _id
      name
      phoneNo
      email
      isAdmin
    }
    brand {
      _id
      name
    }
    category {
      _id
      name
    }
    subcategory {
      _id
      name
    }
    location {
      type
      coordinates
    }
    questions {
      _id
      question
      ans
      type
    }
    rating
    numReviews
    createdAt
    updatedAt
  }
`

export const USER_FIELDS = gql`
  fragment UserFields on User {
    _id
    name
    email
    phoneNo
    isAdmin
  }
`

// Danh sách sản phẩm — 1 query dùng chung cho list / search / theo category:
// truyền `term` thì đi searchProducts, truyền `categoryId` thì đi
// productsByCategory, còn lại đi products (xem productActions).
export const PRODUCTS = gql`
  query Products($page: Int, $limit: Int, $categoryId: ID, $subCategoryId: ID) {
    products(
      page: $page
      limit: $limit
      categoryId: $categoryId
      subCategoryId: $subCategoryId
    ) {
      items {
        ...ProductFields
      }
      total
      page
      pages
    }
  }
  ${PRODUCT_FIELDS}
`

export const SEARCH_PRODUCTS = gql`
  query SearchProducts($term: String!, $page: Int, $limit: Int) {
    searchProducts(term: $term, page: $page, limit: $limit) {
      items {
        ...ProductFields
      }
      total
      page
      pages
    }
  }
  ${PRODUCT_FIELDS}
`

export const PRODUCTS_BY_CATEGORY = gql`
  query ProductsByCategory($categoryId: ID!, $page: Int, $limit: Int) {
    productsByCategory(categoryId: $categoryId, page: $page, limit: $limit) {
      items {
        ...ProductFields
      }
      total
      page
      pages
    }
  }
  ${PRODUCT_FIELDS}
`

export const PRODUCT_DETAILS = gql`
  query ProductDetails($id: ID!) {
    product(id: $id) {
      ...ProductFields
    }
  }
  ${PRODUCT_FIELDS}
`

export const CATEGORIES = gql`
  query Categories {
    categories {
      _id
      name
    }
  }
`

export const SUBCATEGORIES = gql`
  query SubCategories($categoryId: ID) {
    subCategories(categoryId: $categoryId) {
      _id
      name
    }
  }
`

export const BRANDS = gql`
  query Brands {
    brands {
      _id
      name
    }
  }
`

export const USER_PROFILE = gql`
  query Me {
    me {
      ...UserFields
    }
  }
  ${USER_FIELDS}
`

export const USERS_LIST = gql`
  query Users {
    users {
      ...UserFields
    }
  }
  ${USER_FIELDS}
`

export const USER_BY_ID = gql`
  query UserById($id: ID!) {
    userById(id: $id) {
      ...UserFields
    }
  }
  ${USER_FIELDS}
`

export const MY_CART = gql`
  query MyCart {
    myCart {
      _id
      user {
        _id
      }
      items {
        product {
          ...ProductFields
        }
        qty
      }
    }
  }
  ${PRODUCT_FIELDS}
`

export const MY_ORDERS = gql`
  query MyOrders {
    myOrders {
      _id
      user {
        _id
        name
        email
      }
      items {
        product {
          _id
          name
          image
        }
        qty
        name
        image
      }
      status
      createdAt
      updatedAt
    }
  }
`

export const ORDER_DETAILS = gql`
  query OrderById($id: ID!) {
    orderById(id: $id) {
      _id
      user {
        _id
        name
        email
      }
      items {
        product {
          _id
          name
          image
        }
        qty
        name
        image
      }
      status
      createdAt
      updatedAt
    }
  }
`

export const ORDERS_LIST = gql`
  query Orders {
    orders {
      _id
      user {
        _id
        name
        email
      }
      items {
        product {
          _id
          name
          image
        }
        qty
        name
        image
      }
      status
      createdAt
      updatedAt
    }
  }
`

export const PRODUCT_REVIEWS = gql`
  query ProductReviews($productId: ID!) {
    productReviews(productId: $productId) {
      _id
      rating
      comment
      createdAt
      user {
        _id
        name
      }
    }
  }
`

export const MY_APPLICATIONS = gql`
  query MyApplications {
    myApplications {
      _id
      product {
        _id
        name
        image
      }
      user {
        _id
        name
        email
      }
      questions {
        _id
        question
        ans
        type
      }
      createdAt
      updatedAt
    }
  }
`

export const APPLICATIONS = gql`
  query Applications {
    applications {
      _id
      product {
        _id
        name
        image
      }
      user {
        _id
        name
        email
      }
      questions {
        _id
        question
        ans
        type
      }
      createdAt
      updatedAt
    }
  }
`

export const APPLICATION_BY_ID = gql`
  query ApplicationById($id: ID!) {
    applicationById(id: $id) {
      _id
      product {
        _id
        name
        image
      }
      user {
        _id
        name
        email
      }
      questions {
        _id
        question
        ans
        type
      }
      createdAt
      updatedAt
    }
  }
`

// Backend chưa chốt field của dashboardStats trong spec đợt này —
// chỉ xin __typename để operation hợp lệ; bổ sung field khi backend chốt.
export const DASHBOARD_STATS = gql`
  query DashboardStats {
    dashboardStats {
      __typename
    }
  }
`
