import { STATUS_CODES } from 'node:http'
import { WebSocket, WebSocketServer } from 'ws'
import { adminSession, sessionHeaders, httpError } from './java.js'

export function connectNotifications(server) {
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 1024 })

  server.on('upgrade', async (request, socket, head) => {
    socket.on('error', () => socket.destroy())
    try {
      if (request.url !== '/api/notifications') throw httpError(404, 'Такого адреса нет')
      const scheme = request.headers['x-forwarded-proto']
      if (!['http', 'https'].includes(scheme) || request.headers.origin !== scheme + '://' + request.headers.host) {
        throw httpError(403, 'Источник подключения не разрешен')
      }
      const headers = sessionHeaders(request)
      const session = await adminSession(headers)
      if (socket.destroyed) return
      sockets.handleUpgrade(request, socket, head, ws => {
        ws.headers = headers
        ws.alive = true
        const expiry = setTimeout(() => ws.close(1008, 'Session expired'), session.expiresAt - Date.now())
        ws.on('close', () => clearTimeout(expiry))
        ws.on('error', () => ws.terminate())
        ws.on('pong', () => { ws.alive = true })
        ws.on('message', () => ws.close(1008, 'Notifications only'))
      })
    } catch (error) {
      const status = error.status || 503
      socket.end('HTTP/1.1 ' + status + ' ' + STATUS_CODES[status] + '\r\nConnection: close\r\nContent-Length: 0\r\n\r\n')
    }
  })

  async function checkSession(ws) {
    try {
      await adminSession(ws.headers)
      return ws.readyState === WebSocket.OPEN
    } catch {
      ws.close(1008, 'Session unavailable')
      return false
    }
  }

  const heartbeat = setInterval(() => {
    for (const ws of sockets.clients) {
      if (!ws.alive) {
        ws.terminate()
        continue
      }
      ws.alive = false
      ws.ping()
      checkSession(ws)
    }
  }, 15000)
  server.on('close', () => clearInterval(heartbeat))

  return async function notify(events) {
    await Promise.all(Array.from(sockets.clients, async ws => {
      if (!await checkSession(ws)) return
      for (const event of events) {
        if (ws.bufferedAmount > 1024 * 1024) {
          ws.close(1013, 'Slow connection')
          break
        }
        ws.send(JSON.stringify(event))
      }
    }))
  }
}
