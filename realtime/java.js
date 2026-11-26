const baseUrl = process.env.JAVA_URL || 'http://backend:8080'

export function httpError(status, message, fields = {}) {
  return Object.assign(new Error(message), { status, fields })
}

export function sessionHeaders(request) {
  const headers = { cookie: request.headers.cookie || '' }
  const csrf = request.headers['x-xsrf-token']
  if (csrf) headers['X-XSRF-TOKEN'] = csrf
  return headers
}

export async function javaRequest(path, options = {}) {
  try {
    const response = await fetch(baseUrl + path, { signal: AbortSignal.timeout(30000), ...options })
    if (response.status === 204) return null
    const data = await response.json()
    if (!response.ok) throw httpError(response.status, data.message, data.fields)
    return data
  } catch (error) {
    if (error.status) throw error
    throw httpError(503, 'Не удалось получить ответ сервера студентов')
  }
}

export async function adminSession(headers) {
  const session = await javaRequest('/api/auth/admin-session', { headers })
  if (session.role !== 'ADMIN') throw httpError(403, 'Недостаточно прав для этого действия')
  if (!Number.isFinite(session.expiresAt) || session.expiresAt <= Date.now()) {
    throw httpError(401, 'Нужно войти в аккаунт')
  }
  return session
}
