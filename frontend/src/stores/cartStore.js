import { create } from 'zustand'

// Cart phía client (khi chưa đăng nhập, hoặc hiển thị nhanh trong lúc
// chờ server). Khi đã đăng nhập, cartActions đồng bộ với cart backend
// qua GraphQL rồi cập nhật store này bằng dữ liệu server trả về —
// store không tự bịa dữ liệu khác với server.
const cartItemsFromStorage = () => {
  try {
    return JSON.parse(localStorage.getItem('cartItems') || '[]')
  } catch (e) {
    return []
  }
}

export const useCartStore = create((set, get) => ({
  items: cartItemsFromStorage(),

  addItem: (item) => {
    const existing = get().items.find((x) => x.product === item.product)
    const items = existing
      ? get().items.map((x) => (x.product === item.product ? item : x))
      : [...get().items, item]
    set({ items })
  },

  removeItem: (productId) =>
    set({ items: get().items.filter((x) => x.product !== productId) }),

  setItems: (items) => set({ items: items || [] }),

  clear: () => set({ items: [] }),
}))

export default useCartStore
