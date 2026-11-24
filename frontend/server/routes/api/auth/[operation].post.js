import { forwardAuth } from '../../../utils/auth'

export default defineEventHandler(async event => {
  const operation = getRouterParam(event, 'operation')
  const response = await forwardAuth(event, operation, {
    headers: {
      cookie: getHeader(event, 'cookie') || '',
      'X-XSRF-TOKEN': getHeader(event, 'X-XSRF-TOKEN') || '',
      'Content-Type': getHeader(event, 'content-type') || 'application/json',
      Accept: getHeader(event, 'accept') || '*/*'
    },
    body: operation === 'login' ? await readRawBody(event) : undefined
  })
  return sendWebResponse(event, response)
})
