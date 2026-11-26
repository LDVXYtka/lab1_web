export function getPageAccess(pathname) {
  const path = pathname.toLowerCase().replace(/\/$/, '')
  if (/\/\.{1,2}(\/|$)/.test(path)) return null
  if (path === '/login' || path === '/register') return 'guest'
  if (path === '/activity' || path === '/students/new' || /^\/students\/[^/]+\/edit$/.test(path)) return 'admin'
  if (path === '' || path === '/csv' || path === '/profile' || /^\/students\/[^/]+$/.test(path)) return 'user'
  return null
}

export function getPageRedirect(access, user) {
  if (access === 'guest') return user ? '/' : null
  if (!user) return '/login'
  if (access === 'admin' && user.role !== 'ADMIN') return '/'
  return null
}
