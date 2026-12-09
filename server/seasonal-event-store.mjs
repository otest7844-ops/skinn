import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const EVENT_KINDS = new Set([
  'christmas',
  'new-year',
  'valentines',
  'easter',
  'halloween',
  'independence',
  'african-festival',
  'sports',
  'custom',
])

const DECORATIONS = new Set([
  'snow',
  'gifts',
  'santa',
  'garlands',
  'fireworks',
  'confetti',
  'stars',
  'hearts',
  'roses',
  'eggs',
  'rabbit',
  'flowers',
  'pumpkins',
  'bats',
  'fog',
  'flags',
  'african-patterns',
  'drums',
  'trophy',
  'football',
])

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isValidMonthDay(value) {
  if (typeof value !== 'string' || !/^\d{2}-\d{2}$/.test(value)) return false
  const [month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(2000, month - 1, day))
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

function isValidUtcDateTime(value) {
  if (typeof value !== 'string') return false
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/)
  if (!match) return false
  const [, year, month, day, hour, minute] = match.map(Number)
  const date = new Date(Date.UTC(year, month - 1, day, hour, minute))
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day
    && date.getUTCHours() === hour
    && date.getUTCMinutes() === minute
}

function validateSchedule(schedule) {
  if (!isRecord(schedule) || typeof schedule.type !== 'string') return false
  if (schedule.type === 'annual') {
    return isValidMonthDay(schedule.startMonthDay) && isValidMonthDay(schedule.endMonthDay)
  }
  if (schedule.type === 'easter') {
    return Number.isInteger(schedule.startOffsetDays)
      && schedule.startOffsetDays >= -31
      && schedule.startOffsetDays <= 31
      && Number.isInteger(schedule.endOffsetDays)
      && schedule.endOffsetDays >= -31
      && schedule.endOffsetDays <= 31
      && schedule.endOffsetDays >= schedule.startOffsetDays
  }
  if (schedule.type === 'once') {
    return isValidUtcDateTime(schedule.startAt)
      && isValidUtcDateTime(schedule.endAt)
      && Date.parse(`${schedule.endAt}:00Z`) > Date.parse(`${schedule.startAt}:00Z`)
  }
  return schedule.type === 'manual'
}

export function validateSeasonalEventConfiguration(payload) {
  if (!isRecord(payload) || !Array.isArray(payload.events)) {
    return { ok: false, error: 'La configuration doit contenir une liste d’événements.' }
  }
  if (payload.events.length > 40) {
    return { ok: false, error: 'La configuration est limitée à 40 événements.' }
  }

  const ids = new Set()
  for (const event of payload.events) {
    if (!isRecord(event)
      || typeof event.id !== 'string'
      || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(event.id)
      || ids.has(event.id)
      || typeof event.title !== 'string'
      || event.title.trim().length === 0
      || event.title.length > 80
      || !EVENT_KINDS.has(event.kind)
      || typeof event.enabled !== 'boolean'
      || typeof event.forceActive !== 'boolean'
      || !Number.isInteger(event.priority)
      || event.priority < -1000
      || event.priority > 1000
      || !Array.isArray(event.decorations)
      || event.decorations.length > DECORATIONS.size
      || event.decorations.some((decoration) => !DECORATIONS.has(decoration))
      || new Set(event.decorations).size !== event.decorations.length
      || !validateSchedule(event.schedule)
      || !isRecord(event.reward)
      || typeof event.reward.enabled !== 'boolean'
      || typeof event.reward.label !== 'string'
      || event.reward.label.length > 120
      || typeof event.reward.amount !== 'number'
      || !Number.isFinite(event.reward.amount)
      || event.reward.amount < 0
      || event.reward.amount > 1_000_000_000) {
      return { ok: false, error: 'Un événement contient des champs invalides.' }
    }
    ids.add(event.id)
  }

  return { ok: true }
}

export function createSeasonalEventStore({
  databasePath = resolve('server', 'data', 'seasonal-events.sqlite'),
} = {}) {
  if (databasePath !== ':memory:') mkdirSync(dirname(databasePath), { recursive: true })
  const database = new DatabaseSync(databasePath)
  database.exec(`
    CREATE TABLE IF NOT EXISTS seasonal_event_configuration (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      events_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `)
  const select = database.prepare('SELECT events_json, updated_at FROM seasonal_event_configuration WHERE id = 1')
  const save = database.prepare(`
    INSERT INTO seasonal_event_configuration (id, events_json, updated_at)
    VALUES (1, ?, ?)
    ON CONFLICT(id) DO UPDATE SET events_json = excluded.events_json, updated_at = excluded.updated_at
  `)

  return {
    get() {
      const row = select.get()
      if (!row) return null
      let events
      try {
        events = JSON.parse(row.events_json)
      } catch (error) {
        throw new Error('La configuration saisonnière enregistrée est illisible.', { cause: error })
      }
      const validation = validateSeasonalEventConfiguration({ events })
      if (!validation.ok) throw new Error('La configuration saisonnière enregistrée est invalide.')
      return { events, updatedAt: row.updated_at }
    },
    set(events) {
      const validation = validateSeasonalEventConfiguration({ events })
      if (!validation.ok) throw new TypeError(validation.error)
      const updatedAt = new Date().toISOString()
      save.run(JSON.stringify(events), updatedAt)
      return { events, updatedAt }
    },
    close() {
      database.close()
    },
  }
}
