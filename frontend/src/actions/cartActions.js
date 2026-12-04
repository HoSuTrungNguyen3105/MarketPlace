import client, { getToken } from '../lib/apollo'
import { PRODUCT_DETAILS, MY_CART } from '../graphql/queries'
import { ADD_TO_CART, REMOVE_FROM_CART } from '../graphql/mutations'
import { useCartStore } from '../stores/cartStore'
import {
  CART_ADD_ITEM,
  CART_REMOVE_ITEM,
  CART_SAVE_SHIPPING_ADDRESS,
  CART_SAVE_PAYMENT_METHOD,
} from '../constants/cartConstants'

// Map 1 product GraphQL -> item shape cartReducers/CartScreen đang dùng:
// { product, name, image, price, countInStock, qty }
// Product GraphQL KHÔNG có price/countInStock:
//  - price: chỉ dùng giá thật nếu backend có trả, không có thì 0 —
//    CartScreen/PlaceOrderScreen nhân qty * price nên tổng hiển thị 0
//    với sản phẩm không giá (trung thực, không bịa giá).
//  - countInStock: không có tồn kho thật nên đặt trần lớn (99) để
//    dropdown chọn số lượng ở CartScreen dùng được tự do.
export const cartItemFromProduct = (product, qty) => ({
  product: product._id,
  name: product.name,
  image: product.image,
  price: typeof product.price === 'number' ? product.price : 0,
  countInStock:
    typeof product.countInStock === 'number'
      ? product.countInStock
      : Math.max(99, qty || 1),
  qty,
})

// Map 1 item của cart backend { product: {...}, qty } -> cùng shape trên.
export const cartItemFromServerItem = (item) => {
  const product = item.product || {}
  if (typeof product === 'object' && product._id) {
    return cartItemFromProduct(product, item.qty)
  }
  return {
    product: product,
    name: item.name || '',
    image: item.image || '',
    price: typeof item.price === 'number' ? item.price : 0,
    countInStock: Math.max(99, item.qty || 1),
    qty: item.qty,
  }
}

// Lấy cart thật từ backend (query myCart) và map sang shape local.
export const fetchServerCartItems = async () => {
  const { data } = await client.query({
    query: MY_CART,
    fetchPolicy: 'network-only',
  })
  if (!data.myCart || !data.myCart.items) return []
  return data.myCart.items.map(cartItemFromServerItem)
}

const persistCart = (getState) => {
  const items = getState().cart.cartItems
  localStorage.setItem('cartItems', JSON.stringify(items))
  useCartStore.getState().setItems(items)
}

export const addToCart = (id, qty) => async (dispatch, getState) => {
  if (getToken()) {
    // Đã đăng nhập: cart thật nằm ở backend — mutation addToCart rồi
    // đọc lại myCart để dispatch đúng dữ liệu server.
    try {
      await client.mutate({
        mutation: ADD_TO_CART,
        variables: { productId: id, qty },
      })

      const serverItems = await fetchServerCartItems()
      const item =
        serverItems.find((x) => String(x.product) === String(id)) ||
        serverItems[serverItems.length - 1]

      if (item) {
        dispatch({ type: CART_ADD_ITEM, payload: item })
        persistCart(getState)
        return
      }
      // Server không trả item tương ứng — rơi xuống luồng local bên dưới.
    } catch (error) {
      // Backend cart lỗi — rơi xuống luồng local để UI vẫn dùng được.
      console.error('addToCart (server) failed, falling back to local:', error)
    }
  }

  // Chưa đăng nhập (hoặc fallback): lấy product qua Apollo
  // PRODUCT_DETAILS — thay REST GET /api/products/:id đã chết.
  const { data } = await client.query({
    query: PRODUCT_DETAILS,
    variables: { id },
    fetchPolicy: 'network-only',
  })

  const product = Array.isArray(data.product) ? data.product[0] : data.product

  dispatch({
    type: CART_ADD_ITEM,
    payload: cartItemFromProduct(product, qty),
  })

  persistCart(getState)
}

export const removeFromCart = (id) => async (dispatch, getState) => {
  if (getToken()) {
    try {
      await client.mutate({
        mutation: REMOVE_FROM_CART,
        variables: { productId: id },
      })
    } catch (error) {
      console.error('removeFromCart (server) failed:', error)
    }
  }

  dispatch({
    type: CART_REMOVE_ITEM,
    payload: id,
  })

  persistCart(getState)
}

export const saveShippingAddress = (data) => (dispatch) => {
  dispatch({
    type: CART_SAVE_SHIPPING_ADDRESS,
    payload: data,
  })

  localStorage.setItem('shippingAddress', JSON.stringify(data))
}

export const savePaymentMethod = (data) => (dispatch) => {
  dispatch({
    type: CART_SAVE_PAYMENT_METHOD,
    payload: data,
  })

  localStorage.setItem('paymentMethod', JSON.stringify(data))
}
