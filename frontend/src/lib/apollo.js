import { ApolloClient, InMemoryCache, HttpLink } from '@apollo/client'
import { setContext } from '@apollo/client/link/context'

// ---------------------------------------------------------------------------
// userInfo trong localStorage có thể ở nhiều shape (dữ liệu cũ + mới):
//  - MỚI (từ đợt Apollo này): object user phẳng  { _id, name, ..., token }
//  - CŨ:  toàn bộ body response axios của GraphQL cũ, token nằm ở
//         data.authUser.token / data.registerUser.token /
//         data.updateUserProfile.token / ...
// Các helper dưới đây chuẩn hoá việc đọc để mọi nơi dùng chung một cách.
// ---------------------------------------------------------------------------

export const parseUserInfo = () => {
  try {
    const raw = localStorage.getItem('userInfo')
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return null

    // Shape phẳng (mới)
    if (parsed._id || parsed.token || parsed.email) return parsed

    // Shape cũ: { data: { authUser|registerUser|updateUserProfile|login|register: {...} } }
    const inner = parsed.data || parsed.userInfo || {}
    const candidate =
      inner.authUser ||
      inner.registerUser ||
      inner.updateUserProfile ||
      inner.login ||
      inner.register ||
      inner.updateProfile ||
      null
    if (candidate) return candidate

    return parsed
  } catch (e) {
    return null
  }
}

export const getToken = () => {
  const user = parseUserInfo()
  if (user && user.token) return user.token

  // Fallback: đào sâu trong shape thô phòng trường hợp parseUserInfo chưa phủ
  try {
    const parsed = JSON.parse(localStorage.getItem('userInfo') || 'null')
    const data = parsed && parsed.data
    if (data) {
      const keys = Object.keys(data)
      for (let i = 0; i < keys.length; i++) {
        const value = data[keys[i]]
        if (value && value.token) return value.token
      }
    }
  } catch (e) {
    // bỏ qua
  }
  return null
}

const httpLink = new HttpLink({
  uri: process.env.REACT_APP_GRAPHQL_URL || 'http://localhost:5000/graphql',
})

const authLink = setContext((_, { headers }) => {
  const token = getToken()
  return {
    headers: {
      ...headers,
      authorization: token ? `Bearer ${token}` : '',
    },
  }
})

export const client = new ApolloClient({
  link: authLink.concat(httpLink),
  cache: new InMemoryCache(),
})

export default client
