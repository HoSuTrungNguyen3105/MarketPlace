import client from '../lib/apollo'
import { getErrorMessage, isAuthError } from '../lib/errors'
import {
	PRODUCTS,
	SEARCH_PRODUCTS,
	PRODUCTS_BY_CATEGORY,
	PRODUCT_DETAILS,
	PRODUCT_REVIEWS,
} from '../graphql/queries'
import {
	CREATE_PRODUCT,
	UPDATE_PRODUCT,
	DELETE_PRODUCT,
	CREATE_REVIEW,
} from '../graphql/mutations'
import {
	PRODUCT_LIST_REQUEST,
	PRODUCT_LIST_SUCCESS,
	PRODUCT_LIST_FAIL,
	PRODUCT_DETAILS_REQUEST,
	PRODUCT_DETAILS_SUCCESS,
	PRODUCT_DETAILS_FAIL,
	PRODUCT_DELETE_SUCCESS,
	PRODUCT_DELETE_REQUEST,
	PRODUCT_DELETE_FAIL,
	PRODUCT_CREATE_REQUEST,
	PRODUCT_CREATE_SUCCESS,
	PRODUCT_CREATE_FAIL,
	PRODUCT_UPDATE_REQUEST,
	PRODUCT_UPDATE_SUCCESS,
	PRODUCT_UPDATE_FAIL,
	PRODUCT_CREATE_REVIEW_REQUEST,
	PRODUCT_CREATE_REVIEW_SUCCESS,
	PRODUCT_CREATE_REVIEW_FAIL,
	PRODUCT_TOP_REQUEST,
	PRODUCT_TOP_SUCCESS,
	PRODUCT_TOP_FAIL,
} from '../constants/productConstants'
import { logout } from './userActions'

// Product GraphQL không có price/countInStock — không bịa 2 field này ở
// cấp product; screens hiển thị product không dùng chúng (chỉ cart dùng,
// xem cartActions). Chỉ đảm bảo `reviews` luôn là mảng để reducer/screens
// không vỡ khi GraphQL không trả kèm.
const normalizeProduct = (product) => {
	if (!product) return product
	return {
		...product,
		reviews: product.reviews || [],
		rating: typeof product.rating === 'number' ? product.rating : 0,
		numReviews: typeof product.numReviews === 'number' ? product.numReviews : 0,
	}
}

// Lọc input gửi lên createProduct/updateProduct: chỉ giữ field thuộc
// Product thật, bỏ price/countInStock/_id (GraphQL Product không có).
const toProductInput = (product) => {
	const input = {}
	const allowed = [
		'name',
		'image',
		'description',
		'brand',
		'category',
		'subcategory',
		'location',
		'questions',
	]
	allowed.forEach((key) => {
		if (product[key] !== undefined) input[key] = product[key]
	})
	// Form cũ có thể gửi brandId/categoryId/subCategoryId thay cho object/id
	if (input.brand === undefined && product.brandId !== undefined) {
		input.brand = product.brandId
	}
	if (input.category === undefined && product.categoryId !== undefined) {
		input.category = product.categoryId
	}
	if (input.subcategory === undefined && product.subCategoryId !== undefined) {
		input.subcategory = product.subCategoryId
	}
	return input
}

export const listProducts = (keyword = '', pageNumber = 1) => async (dispatch) => {
	try {
		dispatch({ type: PRODUCT_LIST_REQUEST })

		let page
		if (keyword) {
			const { data } = await client.query({
				query: SEARCH_PRODUCTS,
				variables: { term: keyword, page: pageNumber, limit: 100 },
				fetchPolicy: 'network-only',
			})
			page = data.searchProducts
		} else {
			const { data } = await client.query({
				query: PRODUCTS,
				variables: { page: pageNumber, limit: 100 },
				fetchPolicy: 'network-only',
			})
			page = data.products
		}

		dispatch({
			type: PRODUCT_LIST_SUCCESS,
			payload: (page.items || []).map(normalizeProduct),
		})
	} catch (error) {
		dispatch({
			type: PRODUCT_LIST_FAIL,
			payload: getErrorMessage(error),
		})
	}
}

export const listProductByCategory = (categoryId, pageNumber = 1) => async (
	dispatch
) => {
	try {
		dispatch({ type: PRODUCT_LIST_REQUEST })

		const { data } = await client.query({
			query: PRODUCTS_BY_CATEGORY,
			variables: { categoryId, page: pageNumber, limit: 100 },
			fetchPolicy: 'network-only',
		})

		dispatch({
			type: PRODUCT_LIST_SUCCESS,
			payload: (data.productsByCategory.items || []).map(normalizeProduct),
		})
	} catch (error) {
		dispatch({
			type: PRODUCT_LIST_FAIL,
			payload: getErrorMessage(error),
		})
	}
}

export const listProductDetails = (id) => async (dispatch) => {
	try {
		dispatch({ type: PRODUCT_DETAILS_REQUEST })

		const { data } = await client.query({
			query: PRODUCT_DETAILS,
			variables: { id },
			fetchPolicy: 'network-only',
		})

		const product = normalizeProduct(
			Array.isArray(data.product) ? data.product[0] : data.product
		)

		// Reviews nằm ở query riêng productReviews — gắn vào product.reviews
		// cho đúng shape reducer/screens cũ. Lỗi query reviews không làm
		// hỏng chi tiết sản phẩm.
		try {
			const reviewsResult = await client.query({
				query: PRODUCT_REVIEWS,
				variables: { productId: id },
				fetchPolicy: 'network-only',
			})
			product.reviews = (reviewsResult.data.productReviews || []).map(
				(review) => ({
					...review,
					name: review.user && review.user.name ? review.user.name : '',
				})
			)
		} catch (reviewError) {
			product.reviews = product.reviews || []
		}

		dispatch({
			type: PRODUCT_DETAILS_SUCCESS,
			payload: product,
		})
	} catch (error) {
		dispatch({
			type: PRODUCT_DETAILS_FAIL,
			payload: getErrorMessage(error),
		})
	}
}

export const deleteProduct = (id) => async (dispatch, getState) => {
	try {
		dispatch({ type: PRODUCT_DELETE_REQUEST })

		// Trước đây gọi REST DELETE /api/products/:id (backend không có) —
		// nay dùng mutation deleteProduct.
		await client.mutate({
			mutation: DELETE_PRODUCT,
			variables: { id },
		})

		dispatch({ type: PRODUCT_DELETE_SUCCESS })
	} catch (error) {
		const message = getErrorMessage(error)
		if (isAuthError(message)) {
			dispatch(logout())
		}
		dispatch({
			type: PRODUCT_DELETE_FAIL,
			payload: message,
		})
	}
}

export const createProduct = (product) => async (dispatch, getState) => {
	try {
		dispatch({ type: PRODUCT_CREATE_REQUEST })

		const { data } = await client.mutate({
			mutation: CREATE_PRODUCT,
			variables: { input: toProductInput(product || {}) },
		})

		dispatch({
			type: PRODUCT_CREATE_SUCCESS,
			payload: normalizeProduct(data.createProduct),
		})
	} catch (error) {
		const message = getErrorMessage(error)
		if (isAuthError(message)) {
			dispatch(logout())
		}
		dispatch({
			type: PRODUCT_CREATE_FAIL,
			payload: message,
		})
	}
}

export const updateProduct = (product) => async (dispatch, getState) => {
	try {
		dispatch({ type: PRODUCT_UPDATE_REQUEST })

		const { data } = await client.mutate({
			mutation: UPDATE_PRODUCT,
			variables: { id: product._id, input: toProductInput(product) },
		})

		const updated = normalizeProduct(data.updateProduct)

		dispatch({
			type: PRODUCT_UPDATE_SUCCESS,
			payload: updated,
		})
		dispatch({ type: PRODUCT_DETAILS_SUCCESS, payload: updated })
	} catch (error) {
		const message = getErrorMessage(error)
		if (isAuthError(message)) {
			dispatch(logout())
		}
		dispatch({
			type: PRODUCT_UPDATE_FAIL,
			payload: message,
		})
	}
}

export const createProductReview = (productId, review) => async (
	dispatch,
	getState
) => {
	try {
		dispatch({ type: PRODUCT_CREATE_REVIEW_REQUEST })

		// Trước đây gọi REST POST /api/products/:id/reviews (không tồn tại) —
		// nay dùng mutation createReview(productId, rating, comment).
		await client.mutate({
			mutation: CREATE_REVIEW,
			variables: {
				productId,
				rating: review && review.rating ? Number(review.rating) : undefined,
				comment: review ? review.comment : undefined,
			},
		})

		dispatch({ type: PRODUCT_CREATE_REVIEW_SUCCESS })
	} catch (error) {
		const message = getErrorMessage(error)
		if (isAuthError(message)) {
			dispatch(logout())
		}
		dispatch({
			type: PRODUCT_CREATE_REVIEW_FAIL,
			payload: message,
		})
	}
}

export const listTopProducts = () => async (dispatch) => {
	try {
		dispatch({ type: PRODUCT_TOP_REQUEST })

		// Backend mới không có sort theo rating — tạm lấy trang đầu của
		// products (không đảm bảo thứ tự rating) cho ProductCarousel /
		// ProductListScreen như ghi chú trong báo cáo đợt này.
		const { data } = await client.query({
			query: PRODUCTS,
			variables: { page: 1, limit: 6 },
			fetchPolicy: 'network-only',
		})

		dispatch({
			type: PRODUCT_TOP_SUCCESS,
			payload: (data.products.items || []).map(normalizeProduct),
		})
	} catch (error) {
		dispatch({
			type: PRODUCT_TOP_FAIL,
			payload: getErrorMessage(error),
		})
	}
}
