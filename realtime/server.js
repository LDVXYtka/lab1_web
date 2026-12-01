import { createServer } from 'node:http'
import { readActivity, collectEvents } from './journal.js'
import { connectNotifications } from './notifications.js'
import { exportStudents, importStudents } from './csv.js'
import { adminSession, sessionHeaders, httpError } from './java.js'

function requireMethod(request, response, method) {
  if (request.method === method) return
  response.setHeader('Allow', method)
  throw httpError(405, 'Этот метод не поддерживается по этому адресу')
}

const server = createServer(async (request, response) => {
  response.setHeader('Cache-Control', 'private, no-store')
  response.setHeader('Content-Type', 'application/json; charset=utf-8')
  try {
    const url = new URL(request.url, 'http://localhost')
    if (url.pathname === '/health') {
      requireMethod(request, response, 'GET')
      response.end(JSON.stringify({ status: 'ok' }))
    } else if (url.pathname === '/api/activity') {
      requireMethod(request, response, 'GET')
      await adminSession(sessionHeaders(request))
      response.end(JSON.stringify(await readActivity(url.searchParams.get('before'))))
    } else if (url.pathname === '/api/students/export') {
      requireMethod(request, response, 'GET')
      await exportStudents(request, response)
    } else if (url.pathname === '/api/students/import') {
      requireMethod(request, response, 'POST')
      response.end(JSON.stringify(await importStudents(request, response)))
    } else {
      throw httpError(404, 'Такого адреса нет')
    }
  } catch (error) {
    if (response.headersSent || response.destroyed) return
    response.statusCode = error.status || 500
    response.end(JSON.stringify({
      status: response.statusCode,
      message: error.status ? error.message : 'Ошибка на сервере',
      fields: error.fields || {}
    }))
  }
})

const notify = connectNotifications(server)
server.listen(3001)
collectEvents(notify).catch(error => {
  console.error(error.message)
  process.exit(1)
})
