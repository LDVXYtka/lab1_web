import { getPageAccess, getPageRedirect } from '#shared/pageAccess'

export default defineNuxtRouteMiddleware(async to => {
  if (import.meta.server || !to.matched.length) return
  const access = getPageAccess(to.path)
  if (!access) return
  const { $session } = useNuxtApp()
  let user
  try {
    user = await $session.loadUser()
  } catch (error) {
    throw createError({ statusCode: error.status || 503, message: error.message })
  }
  const redirect = getPageRedirect(access, user)
  if (redirect) return navigateTo(redirect, { replace: true })
})
