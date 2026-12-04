import { gql } from '@apollo/client'
import { PRODUCT_FIELDS, USER_FIELDS } from './queries'

const AUTH_FIELDS = gql`
  fragment AuthFields on AuthPayload {
    _id
    name
    email
    phoneNo
    isAdmin
    token
  }
`

export const LOGIN = gql`
  mutation Login($email: String!, $password: String!) {
    login(email: $email, password: $password) {
      ...AuthFields
    }
  }
  ${AUTH_FIELDS}
`

export const REGISTER = gql`
  mutation Register(
    $name: String!
    $email: String!
    $password: String!
    $phoneNo: String!
  ) {
    register(name: $name, email: $email, password: $password, phoneNo: $phoneNo) {
      ...AuthFields
    }
  }
  ${AUTH_FIELDS}
`

export const UPDATE_PROFILE = gql`
  mutation UpdateProfile($input: UpdateProfileInput!) {
    updateProfile(input: $input) {
      ...AuthFields
    }
  }
  ${AUTH_FIELDS}
`

export const UPDATE_USER = gql`
  mutation UpdateUser($id: ID!, $input: UpdateUserInput!) {
    updateUser(id: $id, input: $input) {
      ...UserFields
    }
  }
  ${USER_FIELDS}
`

export const DELETE_USER = gql`
  mutation DeleteUser($id: ID!) {
    deleteUser(id: $id) { msg }
  }
`

export const CREATE_PRODUCT = gql`
  mutation CreateProduct($input: ProductInput!) {
    createProduct(input: $input) {
      ...ProductFields
    }
  }
  ${PRODUCT_FIELDS}
`

export const UPDATE_PRODUCT = gql`
  mutation UpdateProduct($id: ID!, $input: UpdateProductInput!) {
    updateProduct(id: $id, input: $input) {
      ...ProductFields
    }
  }
  ${PRODUCT_FIELDS}
`

export const DELETE_PRODUCT = gql`
  mutation DeleteProduct($id: ID!) {
    deleteProduct(id: $id) { msg }
  }
`

export const CREATE_CATEGORY = gql`
  mutation CreateCategory($name: String!) {
    createCategory(name: $name) {
      _id
      name
    }
  }
`

export const UPDATE_CATEGORY = gql`
  mutation UpdateCategory($id: ID!, $name: String!) {
    updateCategory(id: $id, name: $name) {
      _id
      name
    }
  }
`

export const DELETE_CATEGORY = gql`
  mutation DeleteCategory($id: ID!) {
    deleteCategory(id: $id) { msg }
  }
`

export const CREATE_SUBCATEGORY = gql`
  mutation CreateSubCategory($name: String!, $categoryId: ID!) {
    createSubCategory(name: $name, categoryId: $categoryId) {
      _id
      name
    }
  }
`

export const UPDATE_SUBCATEGORY = gql`
  mutation UpdateSubCategory($id: ID!, $name: String!) {
    updateSubCategory(id: $id, name: $name) {
      _id
      name
    }
  }
`

export const DELETE_SUBCATEGORY = gql`
  mutation DeleteSubCategory($id: ID!) {
    deleteSubCategory(id: $id) { msg }
  }
`

export const ADD_TO_CART = gql`
  mutation AddToCart($productId: ID!, $qty: Int) {
    addToCart(productId: $productId, qty: $qty) {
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

export const UPDATE_CART_ITEM = gql`
  mutation UpdateCartItem($productId: ID!, $qty: Int!) {
    updateCartItem(productId: $productId, qty: $qty) {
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

export const REMOVE_FROM_CART = gql`
  mutation RemoveFromCart($productId: ID!) {
    removeFromCart(productId: $productId) {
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

export const CLEAR_CART = gql`
  mutation ClearCart {
    clearCart {
      _id
      user {
        _id
      }
      items {
        product {
          _id
        }
        qty
      }
    }
  }
`

export const CREATE_ORDER = gql`
  mutation CreateOrder {
    createOrder {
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

export const UPDATE_ORDER_STATUS = gql`
  mutation UpdateOrderStatus($id: ID!, $status: OrderStatus!) {
    updateOrderStatus(id: $id, status: $status) {
      _id
      status
      createdAt
      updatedAt
    }
  }
`

export const CREATE_REVIEW = gql`
  mutation CreateReview($productId: ID!, $rating: Float!, $comment: String) {
    createReview(productId: $productId, rating: $rating, comment: $comment) {
      _id
      rating
      comment
      createdAt
    }
  }
`

export const UPDATE_REVIEW = gql`
  mutation UpdateReview($id: ID!, $rating: Float, $comment: String) {
    updateReview(id: $id, rating: $rating, comment: $comment) {
      _id
      rating
      comment
      createdAt
    }
  }
`

export const CREATE_APPLICATION = gql`
  mutation CreateApplication($productId: ID!, $questions: [QuestionInput!]) {
    createApplication(productId: $productId, questions: $questions) {
      _id
      product {
        _id
        name
        image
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

export const UPDATE_APPLICATION_RETURNED = gql`
  mutation UpdateApplicationReturned($id: ID!) {
    updateApplicationReturned(id: $id) {
      _id
      createdAt
      updatedAt
    }
  }
`
