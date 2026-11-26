export function handlePageError(error, message) {
  const statusCode = error.statusCode || error.status || 500
  if (statusCode === 401) return navigateTo('/login?expired=1', { replace: true })
  throw createError({ statusCode, message: error.message || message, fatal: true })
}
