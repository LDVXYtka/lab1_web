import { setTimeout as delay } from 'node:timers/promises'
import { httpError, javaRequest } from './java.js'

const notified = new Set()

function serviceHeaders() {
  if (!process.env.SERVICE_KEY) throw new Error('Не задан SERVICE_KEY')
  return { 'X-Service-Key': process.env.SERVICE_KEY, 'Content-Type': 'application/json' }
}

export async function readActivity(before) {
  const cursor = before === null ? null : Number(before)
  if (before !== null && (!/^\d+$/.test(before) || !Number.isSafeInteger(cursor) || cursor < 1)) {
    throw httpError(400, 'Некорректный номер события')
  }
  const path = cursor === null
    ? '/internal/student-events/history'
    : '/internal/student-events/history?before=' + cursor
  const items = await javaRequest(path, { headers: serviceHeaders() })
  const page = items.slice(0, 50)
  return { items: page, nextBefore: items.length > page.length ? page.at(-1).id : null }
}

export async function collectEvents(notify) {
  const headers = serviceHeaders()
  while (true) {
    try {
      const events = await javaRequest('/internal/student-events', { headers })
      if (events.length) {
        const fresh = events.filter(event => !notified.has(event.id))
        if (fresh.length) {
          await notify(fresh)
          for (const event of fresh) notified.add(event.id)
        }
        const ids = events.map(event => event.id)
        await javaRequest('/internal/student-events/ack', {
          method: 'POST', headers, body: JSON.stringify(ids)
        })
        for (const id of ids) notified.delete(id)
        continue
      }
    } catch (error) {
      console.error('Не удалось обработать события:', error.message)
      await delay(1500)
    }
    await delay(650)
  }
}
