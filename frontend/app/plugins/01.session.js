import { useAuthStore } from '~/stores/auth'
import { createApi } from '#shared/api'
import { createSession } from '~/utils/session'

export default defineNuxtPlugin(nuxtApp => {
  const auth = useAuthStore(nuxtApp.$pinia)
  const withAuthLock = (action, signal) => {
    if (navigator.locks) {
      return navigator.locks.request('lab6-session', { signal }, action)
    }
    return action()
  }
  let api
  if (import.meta.server) {
    const { api: serverApi, pageUser, finishPageSession } = useRequestEvent().context
    api = serverApi
    if (pageUser !== undefined) {
      auth.setUser(pageUser)
      nuxtApp.hook('app:error', finishPageSession)
      nuxtApp.hook('app:rendered', async () => {
        const redirect = await finishPageSession()
        if (redirect) return nuxtApp.runWithContext(() => navigateTo(redirect))
      })
    }
  } else {
    api = createApi(fetch, withAuthLock)
  }
  let notifyAuthChange = () => {}
  if (import.meta.client) {
    const key = 'lab6-session-change'
    const checkSession = event => {
      if (event?.type === 'storage' && event.key !== key) return
      try {
        const value = event?.type === 'storage' ? event.newValue : localStorage.getItem(key)
        const changedAt = Number(value?.split(':')[0])
        if (changedAt >= Math.floor(performance.timeOrigin)) window.location.reload()
      } catch {}
    }
    notifyAuthChange = () => {
      try {
        localStorage.setItem(key, Date.now() + ':' + Math.random())
      } catch {}
    }
    window.addEventListener('storage', checkSession)
    window.addEventListener('pageshow', checkSession)
    checkSession()
    nuxtApp.vueApp.onUnmount(() => {
      window.removeEventListener('storage', checkSession)
      window.removeEventListener('pageshow', checkSession)
    })
  }
  const session = createSession(api, auth, () => {
    nuxtApp.$students?.clear()
    if (import.meta.client) nuxtApp.runWithContext(() => clearNuxtData())
  }, notifyAuthChange)

  api.onSessionExpired(() => {
    session.clearSession()
    if (import.meta.client) {
      nuxtApp.runWithContext(() => navigateTo({ path: '/login', query: { expired: '1' } }, { replace: true }))
    }
  })

  return { provide: { api, session } }
})
