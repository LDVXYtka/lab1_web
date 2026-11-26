import { createApi } from '#shared/api'
import { getPageAccess, getPageRedirect } from '#shared/pageAccess'
import { finishPageSession, forwardAuth } from '../utils/auth'

export default defineEventHandler(async event => {
  event.context.authOwner = { startedAt: performance.now(), response: event.node.res, entries: [] }
  const cookies = new Map()
  for (const part of (getRequestHeader(event, 'cookie') || '').split(';')) {
    const index = part.indexOf('=')
    if (index > 0) cookies.set(part.slice(0, index).trim(), part.slice(index + 1).trim())
  }

  const api = createApi(async (path, options) => {
    const headers = new Headers(options.headers)
    headers.set('cookie', [...cookies].map(([name, value]) => name + '=' + value).join('; '))
    const config = useRuntimeConfig(event)
    const service = path.split('?', 1)[0] === '/api/activity' ? config.realtimeUrl : config.backendUrl
    const response = path === '/api/auth/refresh'
      ? await forwardAuth(event, 'refresh', { ...options, headers })
      : await fetch(service + path, { ...options, headers })
    for (const cookie of response.headers.getSetCookie()) {
      appendResponseHeader(event, 'set-cookie', cookie)
      const pair = cookie.split(';', 1)[0]
      const index = pair.indexOf('=')
      const name = pair.slice(0, index)
      if (/max-age=0(?:;|$)/i.test(cookie)) cookies.delete(name)
      else cookies.set(name, pair.slice(index + 1))
    }
    return response
  })
  event.context.api = api

  const access = getPageAccess(event.path.split('?', 1)[0])
  if (!access) return
  event.context.finishPageSession = () => finishPageSession(event)
  let user = null
  try {
    user = await api.request('GET', '/api/auth/me')
  } catch (error) {
    if (error.status !== 401) {
      await finishPageSession(event)
      throw createError({ statusCode: error.status || 503, message: error.message })
    }
  }
  event.context.pageUser = user
  const redirect = getPageRedirect(access, user)
  if (redirect) {
    return sendRedirect(event, await finishPageSession(event) || redirect)
  }
})
