// Trích message lỗi dùng chung cho các action Apollo:
// ưu tiên message từ GraphQL errors, sau đó network error, cuối cùng Error.message.
export const getErrorMessage = (error) => {
  if (!error) return 'Unknown error'
  if (error.graphQLErrors && error.graphQLErrors.length > 0) {
    return error.graphQLErrors.map((e) => e.message).join(', ')
  }
  if (error.networkError && error.networkError.message) {
    return error.networkError.message
  }
  return error.message || 'Unknown error'
}

export const isAuthError = (message) =>
  typeof message === 'string' &&
  (message === 'Not authorized, token failed' ||
    /not authorized/i.test(message) ||
    /unauthenticated/i.test(message))
