import { create } from 'zustand'
import { parseUserInfo } from '../lib/apollo'

// Gương (mirror) của Redux userLogin.userInfo cho các phần dùng zustand.
// Nguồn sự thật khi khởi động vẫn là localStorage 'userInfo' (giống store.js);
// userActions login/register/updateProfile/logout gọi setUser/clearUser
// để giữ store này đồng bộ với Redux.
const initialUser = parseUserInfo()

export const useAuthStore = create((set) => ({
  user: initialUser,
  token: initialUser && initialUser.token ? initialUser.token : null,

  setUser: (userInfo) =>
    set({
      user: userInfo || null,
      token: userInfo && userInfo.token ? userInfo.token : null,
    }),

  clearUser: () => set({ user: null, token: null }),
}))

export default useAuthStore
