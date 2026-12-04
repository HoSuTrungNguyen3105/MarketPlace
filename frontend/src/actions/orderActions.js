import client from '../lib/apollo'
import { getErrorMessage, isAuthError } from '../lib/errors'
import { ORDER_DETAILS, MY_ORDERS, ORDERS_LIST } from '../graphql/queries'
import {
  CREATE_ORDER,
  UPDATE_ORDER_STATUS,
  ADD_TO_CART as ADD_TO_CART_MUTATION,
  CLEAR_CART,
} from '../graphql/mutations'
import { fetchServerCartItems } from './cartActions'
import { useCartStore } from '../stores/cartStore'
import { CART_CLEAR_ITEMS } from '../constants/cartConstants'
import {
  ORDER_CREATE_REQUEST,
  ORDER_CREATE_SUCCESS,
  ORDER_CREATE_FAIL,
  ORDER_DETAILS_FAIL,
  ORDER_DETAILS_SUCCESS,
  ORDER_DETAILS_REQUEST,
  ORDER_PAY_FAIL,
  ORDER_PAY_SUCCESS,
  ORDER_PAY_REQUEST,
  ORDER_LIST_MY_REQUEST,
  ORDER_LIST_MY_SUCCESS,
  ORDER_LIST_MY_FAIL,
  ORDER_LIST_FAIL,
  ORDER_LIST_SUCCESS,
  ORDER_LIST_REQUEST,
  ORDER_DELIVER_FAIL,
  ORDER_DELIVER_SUCCESS,
  ORDER_DELIVER_REQUEST,
} from '../constants/orderConstants'
import { logout } from './userActions'

// Map order GraphQL { items: [{ product, qty, name, image }], status, ... }
// -> shape cũ OrderScreen/ProfileScreen đang dùng:
// { orderItems, shippingAddress, isPaid, isDelivered, totalPrice, ... }
// Order GraphQL không có giá/shippingAddress/paymentMethod:
//  - price của từng item: chỉ dùng nếu server trả, không có thì 0
//    (OrderScreen cộng price * qty — hiển thị 0, không bịa giá).
//  - shippingAddress mặc định {} để OrderScreen không crash khi đọc .address.
//  - isPaid suy từ status CONFIRMED/COMPLETED, isDelivered từ COMPLETED —
//    đây là ánh xạ trạng thái thật của backend, không phải dữ liệu giả.
export const normalizeOrder = (order) => {
  if (!order) return order
  const items = order.items || order.orderItems || []
  const orderItems = items.map((item) => {
    const product = item.product || {}
    return {
      product: typeof product === 'object' ? product._id : product,
      name: item.name || product.name || '',
      image: item.image || product.image || '',
      price: typeof item.price === 'number' ? item.price : 0,
      qty: item.qty,
    }
  })
  const status = order.status || ''
  return {
    ...order,
    user:
      order.user && typeof order.user === 'object'
        ? order.user
        : { _id: order.user },
    items,
    orderItems,
    shippingAddress: order.shippingAddress || {},
    paymentMethod: order.paymentMethod || '',
    itemsPrice: typeof order.itemsPrice === 'number' ? order.itemsPrice : 0,
    shippingPrice:
      typeof order.shippingPrice === 'number' ? order.shippingPrice : 0,
    taxPrice: typeof order.taxPrice === 'number' ? order.taxPrice : 0,
    totalPrice: typeof order.totalPrice === 'number' ? order.totalPrice : 0,
    isPaid:
      typeof order.isPaid === 'boolean'
        ? order.isPaid
        : status === 'CONFIRMED' || status === 'COMPLETED',
    paidAt: order.paidAt || null,
    isDelivered:
      typeof order.isDelivered === 'boolean'
        ? order.isDelivered
        : status === 'COMPLETED',
    deliveredAt: order.deliveredAt || null,
  }
}

export const createOrder = (order) => async (dispatch, getState) => {
  try {
    dispatch({ type: ORDER_CREATE_REQUEST })

    // Backend mới: createOrder KHÔNG nhận payload — đơn được tạo từ cart
    // backend của user. Payload cũ PlaceOrderScreen gửi (orderItems,
    // shippingAddress, paymentMethod, các loại giá) không còn chỗ chứa
    // trong schema nên bị bỏ qua; thay vào đó đồng bộ cart backend trước:
    // với mỗi item local chưa có (hoặc khác qty) trên server thì gọi
    // mutation addToCart để server cart khớp giỏ người dùng đang thấy.
    const localItems =
      (order && order.orderItems) || getState().cart.cartItems || []

    try {
      const serverItems = await fetchServerCartItems()
      const serverQtyByProduct = {}
      serverItems.forEach((item) => {
        serverQtyByProduct[String(item.product)] = item.qty
      })

      for (const item of localItems) {
        const productId = item.product
        if (!productId) continue
        if (serverQtyByProduct[String(productId)] !== item.qty) {
          await client.mutate({
            mutation: ADD_TO_CART_MUTATION,
            variables: { productId, qty: item.qty },
          })
        }
      }
    } catch (syncError) {
      // Không chặn tạo đơn vì lỗi đồng bộ phụ — createOrder bên dưới
      // sẽ báo lỗi thật nếu cart backend trống/không hợp lệ.
      console.error('createOrder: sync server cart failed:', syncError)
    }

    const { data } = await client.mutate({ mutation: CREATE_ORDER })

    const created = normalizeOrder(data.createOrder)

    dispatch({
      type: ORDER_CREATE_SUCCESS,
      payload: created,
    })
    dispatch({
      type: CART_CLEAR_ITEMS,
      payload: created,
    })
    localStorage.removeItem('cartItems')
    useCartStore.getState().clear()

    // Dọn cart backend sau khi tạo đơn (nếu backend chưa tự dọn);
    // lỗi ở bước này không làm hỏng đơn đã tạo.
    client.mutate({ mutation: CLEAR_CART }).catch(() => {})
  } catch (error) {
    const message = getErrorMessage(error)
    if (isAuthError(message)) {
      dispatch(logout())
    }
    dispatch({
      type: ORDER_CREATE_FAIL,
      payload: message,
    })
  }
}

export const getOrderDetails = (id) => async (dispatch, getState) => {
  try {
    dispatch({ type: ORDER_DETAILS_REQUEST })

    const { data } = await client.query({
      query: ORDER_DETAILS,
      variables: { id },
      fetchPolicy: 'network-only',
    })

    dispatch({
      type: ORDER_DETAILS_SUCCESS,
      payload: normalizeOrder(data.orderById),
    })
  } catch (error) {
    const message = getErrorMessage(error)
    if (isAuthError(message)) {
      dispatch(logout())
    }
    dispatch({
      type: ORDER_DETAILS_FAIL,
      payload: message,
    })
  }
}

// Backend không còn khái niệm pay/deliver riêng — chỉ có
// updateOrderStatus(id, status) với PENDING/CONFIRMED/COMPLETED/CANCELLED:
//  payOrder     -> CONFIRMED
//  deliverOrder -> COMPLETED
// paymentResult (PayPal) không còn field chứa trong schema nên bỏ qua.
export const payOrder = (orderId, paymentResult) => async (
  dispatch,
  getState
) => {
  try {
    dispatch({ type: ORDER_PAY_REQUEST })

    const { data } = await client.mutate({
      mutation: UPDATE_ORDER_STATUS,
      variables: { id: orderId, status: 'CONFIRMED' },
    })

    dispatch({
      type: ORDER_PAY_SUCCESS,
      payload: data.updateOrderStatus,
    })
  } catch (error) {
    const message = getErrorMessage(error)
    if (isAuthError(message)) {
      dispatch(logout())
    }
    dispatch({
      type: ORDER_PAY_FAIL,
      payload: message,
    })
  }
}

export const deliverOrder = (order) => async (dispatch, getState) => {
  try {
    dispatch({ type: ORDER_DELIVER_REQUEST })

    const { data } = await client.mutate({
      mutation: UPDATE_ORDER_STATUS,
      variables: { id: order._id, status: 'COMPLETED' },
    })

    dispatch({
      type: ORDER_DELIVER_SUCCESS,
      payload: data.updateOrderStatus,
    })
  } catch (error) {
    const message = getErrorMessage(error)
    if (isAuthError(message)) {
      dispatch(logout())
    }
    dispatch({
      type: ORDER_DELIVER_FAIL,
      payload: message,
    })
  }
}

export const listMyOrders = () => async (dispatch, getState) => {
  try {
    dispatch({ type: ORDER_LIST_MY_REQUEST })

    const { data } = await client.query({
      query: MY_ORDERS,
      fetchPolicy: 'network-only',
    })

    dispatch({
      type: ORDER_LIST_MY_SUCCESS,
      payload: (data.myOrders || []).map(normalizeOrder),
    })
  } catch (error) {
    const message = getErrorMessage(error)
    if (isAuthError(message)) {
      dispatch(logout())
    }
    dispatch({
      type: ORDER_LIST_MY_FAIL,
      payload: message,
    })
  }
}

export const listOrders = () => async (dispatch, getState) => {
  try {
    dispatch({ type: ORDER_LIST_REQUEST })

    const { data } = await client.query({
      query: ORDERS_LIST,
      fetchPolicy: 'network-only',
    })

    dispatch({
      type: ORDER_LIST_SUCCESS,
      payload: (data.orders || []).map(normalizeOrder),
    })
  } catch (error) {
    const message = getErrorMessage(error)
    if (isAuthError(message)) {
      dispatch(logout())
    }
    dispatch({
      type: ORDER_LIST_FAIL,
      payload: message,
    })
  }
}
