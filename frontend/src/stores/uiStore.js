import { create } from 'zustand'

// UI state thuần client (không có trên server): sidebar + modal đang mở.
export const useUiStore = create((set) => ({
  sidebarOpen: false,
  toggleSidebar: () =>
    set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  setSidebarOpen: (open) => set({ sidebarOpen: !!open }),

  modalName: null,
  openModal: (name) => set({ modalName: name }),
  closeModal: () => set({ modalName: null }),
}))

export default useUiStore
