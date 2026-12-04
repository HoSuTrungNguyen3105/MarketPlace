import client, { parseUserInfo } from '../lib/apollo'
import { getErrorMessage, isAuthError } from '../lib/errors'
import { LOGIN, REGISTER, UPDATE_PROFILE, UPDATE_USER, DELETE_USER } from '../graphql/mutations'
import { USER_PROFILE, USER_BY_ID, USERS_LIST } from '../graphql/queries'
import { useAuthStore } from '../stores/authStore'
import { useCartStore } from '../stores/cartStore'
import {
	USER_DETAILS_FAIL,
	USER_DETAILS_REQUEST,
	USER_DETAILS_SUCCESS,
	USER_LOGIN_FAIL,
	USER_LOGIN_REQUEST,
	USER_LOGIN_SUCCESS,
	USER_LOGOUT,
	USER_REGISTER_FAIL,
	USER_REGISTER_REQUEST,
	USER_REGISTER_SUCCESS,
	USER_UPDATE_PROFILE_FAIL,
	USER_UPDATE_PROFILE_REQUEST,
	USER_UPDATE_PROFILE_SUCCESS,
	USER_DETAILS_RESET,
	USER_LIST_FAIL,
	USER_LIST_SUCCESS,
	USER_LIST_REQUEST,
	USER_LIST_RESET,
	USER_DELETE_REQUEST,
	USER_DELETE_SUCCESS,
	USER_DELETE_FAIL,
	USER_UPDATE_FAIL,
	USER_UPDATE_SUCCESS,
	USER_UPDATE_REQUEST,
} from '../constants/userConstants'
import { ORDER_LIST_MY_RESET } from '../constants/orderConstants'

// Lưu userInfo dạng PHẲNG (đúng shape reducers/screens đang dùng:
// userInfo._id / .name / .email / .isAdmin / .token).
// Bản cũ lưu cả body response axios khiến sau khi reload userInfo
// thành { data: { authUser } } và screens đọc sai — đã chuẩn hoá ở đây,
// getToken()/parseUserInfo() trong lib/apollo vẫn đọc được shape cũ.
const persistUserInfo = (userInfo) => {
	localStorage.setItem('userInfo', JSON.stringify(userInfo))
	useAuthStore.getState().setUser(userInfo)
}

export const login = (email, password) => async (dispatch) => {
	try {
		dispatch({ type: USER_LOGIN_REQUEST })

		const { data } = await client.mutate({
			mutation: LOGIN,
			variables: { email, password },
		})

		dispatch({
			type: USER_LOGIN_SUCCESS,
			payload: data.login,
		})

		persistUserInfo(data.login)
	} catch (error) {
		dispatch({
			type: USER_LOGIN_FAIL,
			payload: getErrorMessage(error),
		})
	}
}

export const logout = () => (dispatch) => {
	localStorage.removeItem('userInfo')
	localStorage.removeItem('cartItems')
	localStorage.removeItem('shippingAddress')
	localStorage.removeItem('paymentMethod')
	useAuthStore.getState().clearUser()
	useCartStore.getState().clear()
	client.clearStore().catch(() => {})
	dispatch({ type: USER_LOGOUT })
	dispatch({ type: USER_DETAILS_RESET })
	dispatch({ type: ORDER_LIST_MY_RESET })
	dispatch({ type: USER_LIST_RESET })
	document.location.href = '/login'
}

export const register = (name, email, password, phoneNo) => async (dispatch) => {
	try {
		dispatch({ type: USER_REGISTER_REQUEST })

		const variables = { name, email, password }
		// Chỉ gửi phoneNo khi caller truyền thật — bản cũ hardcode
		// '1234567890' là dữ liệu giả nên bỏ.
		if (phoneNo) variables.phoneNo = phoneNo

		const { data } = await client.mutate({
			mutation: REGISTER,
			variables,
		})

		dispatch({
			type: USER_REGISTER_SUCCESS,
			payload: data.register,
		})

		dispatch({
			type: USER_LOGIN_SUCCESS,
			payload: data.register,
		})

		persistUserInfo(data.register)
	} catch (error) {
		dispatch({
			type: USER_REGISTER_FAIL,
			payload: getErrorMessage(error),
		})
	}
}

export const getUserDetails = (id) => async (dispatch, getState) => {
	try {
		dispatch({ type: USER_DETAILS_REQUEST })

		// 'profile' — hoặc id trùng user đang đăng nhập (ProfileScreen gọi
		// bằng userInfo._id của chính mình) — thì dùng query `me`;
		// còn lại (admin xem/sửa user khác) dùng userById.
		const currentUser = parseUserInfo()
		const isSelf =
			id === 'profile' || (currentUser && String(currentUser._id) === String(id))

		let user
		if (isSelf) {
			const { data } = await client.query({
				query: USER_PROFILE,
				fetchPolicy: 'network-only',
			})
			user = data.me
		} else {
			const { data } = await client.query({
				query: USER_BY_ID,
				variables: { id },
				fetchPolicy: 'network-only',
			})
			user = data.userById
		}

		dispatch({
			type: USER_DETAILS_SUCCESS,
			payload: user,
		})
	} catch (error) {
		const message = getErrorMessage(error)
		if (isAuthError(message)) {
			dispatch(logout())
		}
		dispatch({
			type: USER_DETAILS_FAIL,
			payload: message,
		})
	}
}

export const updateUserProfile = (user) => async (dispatch, getState) => {
	try {
		dispatch({ type: USER_UPDATE_PROFILE_REQUEST })

		const input = {}
		if (user.name !== undefined) input.name = user.name
		if (user.email !== undefined) input.email = user.email
		if (user.phoneNo !== undefined) input.phoneNo = user.phoneNo
		// Không gửi password rỗng (form Profile để trống khi không đổi)
		if (user.password) input.password = user.password

		const { data } = await client.mutate({
			mutation: UPDATE_PROFILE,
			variables: { input },
		})

		dispatch({
			type: USER_UPDATE_PROFILE_SUCCESS,
			payload: data.updateProfile,
		})

		dispatch({
			type: USER_LOGIN_SUCCESS,
			payload: data.updateProfile,
		})

		// updateProfile có thể không trả token mới — giữ token cũ nếu thiếu
		const merged = { ...parseUserInfo(), ...data.updateProfile }
		if (!merged.token) {
			const current = parseUserInfo()
			if (current && current.token) merged.token = current.token
		}
		persistUserInfo(merged)
	} catch (error) {
		const message = getErrorMessage(error)
		if (isAuthError(message)) {
			dispatch(logout())
		}
		dispatch({
			type: USER_UPDATE_PROFILE_FAIL,
			payload: message,
		})
	}
}

export const listUsers = () => async (dispatch, getState) => {
	try {
		dispatch({ type: USER_LIST_REQUEST })

		const { data } = await client.query({
			query: USERS_LIST,
			fetchPolicy: 'network-only',
		})

		dispatch({
			type: USER_LIST_SUCCESS,
			payload: data.users,
		})
	} catch (error) {
		const message = getErrorMessage(error)
		if (isAuthError(message)) {
			dispatch(logout())
		}
		dispatch({
			type: USER_LIST_FAIL,
			payload: message,
		})
	}
}

export const deleteUser = (id) => async (dispatch, getState) => {
	try {
		dispatch({ type: USER_DELETE_REQUEST })

		await client.mutate({
			mutation: DELETE_USER,
			variables: { id },
		})

		dispatch({ type: USER_DELETE_SUCCESS })
	} catch (error) {
		const message = getErrorMessage(error)
		if (isAuthError(message)) {
			dispatch(logout())
		}
		dispatch({
			type: USER_DELETE_FAIL,
			payload: message,
		})
	}
}

export const updateUser = (user) => async (dispatch, getState) => {
	try {
		dispatch({ type: USER_UPDATE_REQUEST })

		const input = {}
		if (user.name !== undefined) input.name = user.name
		if (user.email !== undefined) input.email = user.email
		if (user.phoneNo !== undefined) input.phoneNo = user.phoneNo
		if (user.mobile !== undefined && input.phoneNo === undefined) {
			input.phoneNo = user.mobile
		}
		if (user.isAdmin !== undefined) input.isAdmin = user.isAdmin
		// LƯU Ý: bản cũ ép isAdmin: true cho mọi user được sửa — đó là bug,
		// nay tôn trọng đúng giá trị form gửi lên.

		const { data } = await client.mutate({
			mutation: UPDATE_USER,
			variables: { id: user._id, input },
		})

		dispatch({ type: USER_UPDATE_SUCCESS })

		dispatch({ type: USER_DETAILS_SUCCESS, payload: data.updateUser })

		dispatch({ type: USER_DETAILS_RESET })
	} catch (error) {
		const message = getErrorMessage(error)
		if (isAuthError(message)) {
			dispatch(logout())
		}
		dispatch({
			type: USER_UPDATE_FAIL,
			payload: message,
		})
	}
}
