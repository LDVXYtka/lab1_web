import { pipeline } from 'node:stream/promises'
import { parse } from 'csv-parse'
import { adminSession, httpError, javaRequest, sessionHeaders } from './java.js'

const columns = ['name', 'group', 'isu', 'dormitory', 'room', 'term', 'international', 'note']
const maxBytes = 64 * 1024 * 1024
const maxRows = 100000

function csvCell(value) {
  const text = String(value ?? '')
  return /[",\r\n]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text
}

export async function exportStudents(request, response) {
  const { items } = await javaRequest('/api/requests', { headers: sessionHeaders(request) })
  function* lines() {
    yield '\uFEFF' + columns.join(',') + '\r\n'
    for (const student of items) {
      yield columns.map(field => csvCell(student[field])).join(',') + '\r\n'
    }
  }
  response.writeHead(200, {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': 'attachment; filename="students.csv"'
  })
  await pipeline(lines(), response)
}

async function* csvText(request) {
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let bytes = 0
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length
    if (bytes > maxBytes) throw httpError(413, 'Размер файла превышает 64 МиБ')
    yield decoder.decode(chunk, { stream: true })
  }
  yield decoder.decode()
}

async function readCsv(request) {
  if (request.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'text/csv') {
    throw httpError(415, 'Отправьте файл в формате CSV')
  }
  if (Number(request.headers['content-length']) > maxBytes) throw httpError(413, 'Размер файла превышает 64 МиБ')
  const rows = []
  let headerSeen = false
  let nextLine = 1
  const parser = parse({
    raw: true,
    record_delimiter: ['\r\n', '\n', '\r'],
    relax_column_count: true,
    on_record({ record, raw }) {
      const row = nextLine
      nextLine += raw.match(/\r\n|[\r\n]/g)?.length || 0
      return { row, values: record }
    }
  })
  try {
    await pipeline(csvText(request), parser, async records => {
      for await (const record of records) {
        if (!headerSeen) {
          const values = record.values
          if (values.length !== columns.length || !columns.every((name, i) => name === values[i])) {
            throw httpError(400, 'Ожидаются заголовки ' + columns.join(','))
          }
          headerSeen = true
        } else {
          if (rows.length >= maxRows) throw httpError(413, 'Файл содержит больше 100000 строк')
          rows.push(record)
        }
      }
    })
  } catch (error) {
    if (error.status) throw error
    if (error.code === 'ERR_ENCODING_INVALID_ENCODED_DATA') throw httpError(400, 'Сохраните файл в кодировке UTF-8')
    throw httpError(400, 'Некорректный CSV в записи со строки ' + nextLine)
  }
  if (!headerSeen) throw httpError(400, 'Файл не содержит заголовков')
  return rows
}

function studentFromRow(values) {
  const student = Object.fromEntries(columns.map((key, index) => [key, values[index]]))
  if (/^-?\d+$/.test(student.dormitory)) student.dormitory = Number(student.dormitory)
  if (student.international === 'true') student.international = true
  if (student.international === 'false') student.international = false
  return student
}

function sameStudent(student, current) {
  return current && columns.every(field => student[field] === current[field])
}

async function createIfMissing(student, headers) {
  try {
    await javaRequest('/api/requests', { method: 'POST', headers, body: JSON.stringify(student) })
    return true
  } catch (error) {
    if (error.status !== 409 && error.status < 500) throw error
    const failure = error.status === 409 ? error : httpError(503, 'Сервер не подтвердил сохранение, проверьте запись по ИСУ')
    let result
    try {
      result = await javaRequest('/api/requests?isu=' + encodeURIComponent(student.isu), { headers })
    } catch {
      throw failure
    }
    const current = result.items[0]
    if (sameStudent(student, current)) return false
    if (current?.isu === student.isu) throw httpError(409, 'Данные отличаются от записи с таким ИСУ')
    throw failure
  }
}

export async function importStudents(request, response) {
  const headers = sessionHeaders(request)
  await adminSession(headers)
  await javaRequest('/api/auth/csrf', { method: 'POST', headers })
  const rows = await readCsv(request)
  await adminSession(headers)
  const { items } = await javaRequest('/api/requests', { headers })
  const existing = new Map(items.map(student => [student.isu, student]))
  const seen = new Set()
  const errors = []
  const pending = []
  let created = 0
  let unchanged = 0

  for (const { row, values } of rows) {
    if (values.length !== columns.length) {
      errors.push({ row, message: 'В строке должно быть ' + columns.length + ' полей' })
      continue
    }
    const student = studentFromRow(values)
    if (seen.has(student.isu)) {
      errors.push({ row, message: 'ИСУ повторяется в файле' })
      continue
    }
    seen.add(student.isu)
    const current = existing.get(student.isu)
    if (!current) pending.push({ row, student })
    else if (sameStudent(student, current)) unchanged++
    else errors.push({ row, message: 'Данные отличаются от записи с таким ИСУ' })
  }

  const writeHeaders = { ...headers, 'Content-Type': 'application/json' }
  let next = 0
  let stopReason
  while (next < pending.length && !stopReason && !response.destroyed) {
    try {
      await adminSession(headers)
    } catch (error) {
      if (next === 0) throw error
      stopReason = error.message
      break
    }
    if (response.destroyed) return
    const batch = pending.slice(next, next + 8)
    next += batch.length
    await Promise.all(batch.map(async ({ row, student }) => {
      try {
        if (await createIfMissing(student, writeHeaders)) created++
        else unchanged++
      } catch (error) {
        const fields = Object.entries(error.fields || {}).map(([field, message]) => field + ': ' + message)
        errors.push({ row, message: fields.join(', ') || error.message })
        if ([401, 403].includes(error.status) || error.status >= 500) stopReason = error.message
      }
    }))
  }
  if (stopReason) {
    for (const { row } of pending.slice(next)) errors.push({ row, message: 'Строка не отправлена: ' + stopReason })
  }
  errors.sort((a, b) => a.row - b.row)
  return { total: rows.length, created, unchanged, failed: errors.length, errors }
}
