import { open, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { httpError, javaRequest } from './java.js'

const activityDir = process.env.AUDIT_DIR || '/data'
await mkdir(activityDir, { recursive: true })
const file = await open(join(activityDir, 'activity.jsonl'), 'a+')
const byId = new Map()
let savedBytes = 0
let incompleteWrite = false

async function loadActivity() {
  const data = await file.readFile()
  savedBytes = data.lastIndexOf(10) + 1
  if (savedBytes < data.length) await file.truncate(savedBytes)
  for (const line of data.toString('utf8', 0, savedBytes).split('\n')) {
    if (line) {
      const event = JSON.parse(line)
      byId.set(event.id, event)
    }
  }
  await file.sync()
}
await loadActivity()

export function readActivity(before) {
  const cursor = before === null ? Infinity : Number(before)
  if (before !== null && (!/^\d+$/.test(before) || !Number.isSafeInteger(cursor) || cursor < 1)) {
    throw httpError(400, 'Некорректный номер события')
  }
  const items = Array.from(byId.values()).filter(event => event.id < cursor).sort((a, b) => b.id - a.id)
  const page = items.slice(0, 50)
  return { items: page, nextBefore: items.length > page.length ? page.at(-1).id : null }
}

async function recordEvents(events) {
  const fresh = events.filter(event => !byId.has(event.id))
  if (!fresh.length) return []
  if (incompleteWrite) await file.truncate(savedBytes)
  const lines = fresh.map(event => JSON.stringify(event) + '\n').join('')
  incompleteWrite = true
  await file.appendFile(lines)
  await file.sync()
  incompleteWrite = false
  savedBytes += Buffer.byteLength(lines)
  for (const event of fresh) byId.set(event.id, event)
  return fresh
}

export async function collectEvents(notify) {
  if (!process.env.SERVICE_KEY) throw new Error('Не задан SERVICE_KEY')
  const headers = { 'X-Service-Key': process.env.SERVICE_KEY, 'Content-Type': 'application/json' }
  while (true) {
    try {
      const events = await javaRequest('/internal/student-events', { headers })
      if (events.length) {
        const saved = await recordEvents(events)
        if (saved.length) await notify(saved)
        await javaRequest('/internal/student-events/ack', {
          method: 'POST', headers, body: JSON.stringify(events.map(event => event.id))
        })
        continue
      }
    } catch (error) {
      console.error('Не удалось обработать события:', error.message)
      await delay(1500)
    }
    await delay(650)
  }
}
