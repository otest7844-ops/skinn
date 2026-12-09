export type SeasonalEventKind =
  | 'christmas'
  | 'new-year'
  | 'valentines'
  | 'easter'
  | 'halloween'
  | 'independence'
  | 'african-festival'
  | 'sports'
  | 'custom'

export type SeasonalDecoration =
  | 'snow'
  | 'gifts'
  | 'santa'
  | 'garlands'
  | 'fireworks'
  | 'confetti'
  | 'stars'
  | 'hearts'
  | 'roses'
  | 'eggs'
  | 'rabbit'
  | 'flowers'
  | 'pumpkins'
  | 'bats'
  | 'fog'
  | 'flags'
  | 'african-patterns'
  | 'drums'
  | 'trophy'
  | 'football'

export type SeasonalSchedule =
  | { type: 'annual'; startMonthDay: string; endMonthDay: string }
  | { type: 'easter'; startOffsetDays: number; endOffsetDays: number }
  | { type: 'once'; startAt: string; endAt: string }
  | { type: 'manual' }

export type SeasonalEvent = {
  id: string
  title: string
  kind: SeasonalEventKind
  enabled: boolean
  forceActive: boolean
  priority: number
  schedule: SeasonalSchedule
  decorations: SeasonalDecoration[]
  reward: {
    enabled: boolean
    label: string
    amount: number
  }
}

export type SeasonalEventConfiguration = {
  events: SeasonalEvent[] | null
  updatedAt: string | null
}

export type SeasonalEventWindow = {
  startsAt: Date
  endsAt: Date
}

export const SEASONAL_DECORATIONS: Array<{ value: SeasonalDecoration; label: string; symbol: string }> = [
  { value: 'snow', label: 'Neige', symbol: '❄' },
  { value: 'gifts', label: 'Cadeaux', symbol: '🎁' },
  { value: 'santa', label: 'Père Noël', symbol: '🎅' },
  { value: 'garlands', label: 'Guirlandes', symbol: '✨' },
  { value: 'fireworks', label: 'Feux d’artifice', symbol: '🎆' },
  { value: 'confetti', label: 'Confettis', symbol: '🎉' },
  { value: 'stars', label: 'Étoiles', symbol: '⭐' },
  { value: 'hearts', label: 'Cœurs', symbol: '💛' },
  { value: 'roses', label: 'Roses', symbol: '🌹' },
  { value: 'eggs', label: 'Œufs décorés', symbol: '🥚' },
  { value: 'rabbit', label: 'Lapins', symbol: '🐇' },
  { value: 'flowers', label: 'Fleurs', symbol: '🌼' },
  { value: 'pumpkins', label: 'Citrouilles', symbol: '🎃' },
  { value: 'bats', label: 'Chauves-souris', symbol: '🦇' },
  { value: 'fog', label: 'Brume', symbol: '🌫️' },
  { value: 'flags', label: 'Drapeaux', symbol: '🇹🇬' },
  { value: 'african-patterns', label: 'Motifs africains', symbol: '🌍' },
  { value: 'drums', label: 'Tambours', symbol: '🪘' },
  { value: 'trophy', label: 'Trophées', symbol: '🏆' },
  { value: 'football', label: 'Football', symbol: '⚽' },
]

export const SEASONAL_EVENT_KIND_LABELS: Record<SeasonalEventKind, string> = {
  christmas: 'Noël',
  'new-year': 'Nouvel An',
  valentines: 'Saint-Valentin',
  easter: 'Pâques',
  halloween: 'Halloween',
  independence: 'Fête de l’indépendance',
  'african-festival': 'Festival africain',
  sports: 'Événement sportif',
  custom: 'Événement personnalisé',
}

export const SEASONAL_KIND_COLORS: Record<SeasonalEventKind, string> = {
  christmas: '#82d9ba',
  'new-year': '#f6c52f',
  valentines: '#e985a7',
  easter: '#a9bd65',
  halloween: '#d78542',
  independence: '#e6b958',
  'african-festival': '#d58a45',
  sports: '#e1b74c',
  custom: '#dbb86b',
}

export function createDefaultSeasonalEvents(): SeasonalEvent[] {
  return [
    {
      id: 'christmas',
      title: 'Noël',
      kind: 'christmas',
      enabled: true,
      forceActive: false,
      priority: 100,
      schedule: { type: 'annual', startMonthDay: '12-01', endMonthDay: '12-26' },
      decorations: ['snow', 'gifts', 'santa', 'garlands'],
      reward: { enabled: false, label: 'Cadeau de Noël', amount: 0 },
    },
    {
      id: 'new-year',
      title: 'Nouvel An',
      kind: 'new-year',
      enabled: true,
      forceActive: false,
      priority: 95,
      schedule: { type: 'annual', startMonthDay: '12-27', endMonthDay: '01-02' },
      decorations: ['fireworks', 'confetti', 'stars'],
      reward: { enabled: false, label: 'Bonus du Nouvel An', amount: 0 },
    },
    {
      id: 'valentines',
      title: 'Saint-Valentin',
      kind: 'valentines',
      enabled: true,
      forceActive: false,
      priority: 70,
      schedule: { type: 'annual', startMonthDay: '02-07', endMonthDay: '02-15' },
      decorations: ['hearts', 'roses', 'stars'],
      reward: { enabled: false, label: 'Bonus de Saint-Valentin', amount: 0 },
    },
    {
      id: 'easter',
      title: 'Pâques',
      kind: 'easter',
      enabled: true,
      forceActive: false,
      priority: 70,
      schedule: { type: 'easter', startOffsetDays: -7, endOffsetDays: 1 },
      decorations: ['eggs', 'rabbit', 'flowers'],
      reward: { enabled: false, label: 'Cadeau de Pâques', amount: 0 },
    },
    {
      id: 'halloween',
      title: 'Halloween',
      kind: 'halloween',
      enabled: true,
      forceActive: false,
      priority: 70,
      schedule: { type: 'annual', startMonthDay: '10-20', endMonthDay: '11-01' },
      decorations: ['pumpkins', 'bats', 'fog'],
      reward: { enabled: false, label: 'Bonus d’Halloween', amount: 0 },
    },
    {
      id: 'independence',
      title: 'Fête de l’indépendance',
      kind: 'independence',
      enabled: true,
      forceActive: false,
      priority: 65,
      schedule: { type: 'annual', startMonthDay: '04-20', endMonthDay: '04-28' },
      decorations: ['flags', 'stars', 'confetti'],
      reward: { enabled: false, label: 'Bonus de fête nationale', amount: 0 },
    },
    {
      id: 'african-festival',
      title: 'Festival africain',
      kind: 'african-festival',
      enabled: false,
      forceActive: false,
      priority: 60,
      schedule: { type: 'manual' },
      decorations: ['african-patterns', 'drums', 'stars'],
      reward: { enabled: false, label: 'Récompense du festival', amount: 0 },
    },
    {
      id: 'sports',
      title: 'Événement sportif',
      kind: 'sports',
      enabled: false,
      forceActive: false,
      priority: 55,
      schedule: { type: 'manual' },
      decorations: ['trophy', 'football', 'confetti'],
      reward: { enabled: false, label: 'Récompense sportive', amount: 0 },
    },
  ]
}

function parseMonthDay(value: string) {
  const [month, day] = value.split('-').map(Number)
  return { month, day }
}

function createAnnualWindow(schedule: Extract<SeasonalSchedule, { type: 'annual' }>, startYear: number): SeasonalEventWindow | null {
  const start = parseMonthDay(schedule.startMonthDay)
  const end = parseMonthDay(schedule.endMonthDay)
  const startsAt = new Date(Date.UTC(startYear, start.month - 1, start.day, 0, 0, 0, 0))
  const endYear = schedule.endMonthDay < schedule.startMonthDay ? startYear + 1 : startYear
  const endsAt = new Date(Date.UTC(endYear, end.month - 1, end.day, 23, 59, 59, 999))
  if (startsAt.getUTCMonth() !== start.month - 1 || startsAt.getUTCDate() !== start.day
    || endsAt.getUTCMonth() !== end.month - 1 || endsAt.getUTCDate() !== end.day) return null
  return { startsAt, endsAt }
}

function easterSunday(year: number) {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return new Date(Date.UTC(year, month - 1, day, 12, 0, 0, 0))
}

function createEasterWindow(
  schedule: Extract<SeasonalSchedule, { type: 'easter' }>,
  year: number,
): SeasonalEventWindow {
  const startsAt = easterSunday(year)
  startsAt.setUTCDate(startsAt.getUTCDate() + schedule.startOffsetDays)
  startsAt.setUTCHours(0, 0, 0, 0)
  const endsAt = easterSunday(year)
  endsAt.setUTCDate(endsAt.getUTCDate() + schedule.endOffsetDays)
  endsAt.setUTCHours(23, 59, 59, 999)
  return { startsAt, endsAt }
}

function createOnceWindow(schedule: Extract<SeasonalSchedule, { type: 'once' }>): SeasonalEventWindow | null {
  const startsAt = new Date(`${schedule.startAt}:00Z`)
  const endsAt = new Date(`${schedule.endAt}:00Z`)
  return Number.isFinite(startsAt.getTime()) && Number.isFinite(endsAt.getTime()) && endsAt > startsAt
    ? { startsAt, endsAt }
    : null
}

export function getSeasonalEventWindow(event: SeasonalEvent, now = new Date()): SeasonalEventWindow | null {
  if (event.schedule.type === 'manual') return null
  if (event.schedule.type === 'once') return createOnceWindow(event.schedule)

  const year = now.getUTCFullYear()
  const windows: Array<SeasonalEventWindow | null> = []
  if (event.schedule.type === 'annual') {
    for (const startYear of [year - 1, year, year + 1]) {
      windows.push(createAnnualWindow(event.schedule, startYear))
    }
  } else {
    for (const scheduleYear of [year - 1, year, year + 1]) {
      windows.push(createEasterWindow(event.schedule, scheduleYear))
    }
  }

  const validWindows = windows.filter((window): window is SeasonalEventWindow => window !== null)
  return validWindows.find((window) => now >= window.startsAt && now <= window.endsAt)
    ?? validWindows.find((window) => window.startsAt > now)
    ?? validWindows.at(-1)
    ?? null
}

export function selectActiveSeasonalEvent(events: SeasonalEvent[], now = new Date()): SeasonalEvent | null {
  return events
    .filter((event) => event.enabled && (
      event.forceActive
      || (() => {
        const window = getSeasonalEventWindow(event, now)
        return Boolean(window && now >= window.startsAt && now <= window.endsAt)
      })()
    ))
    .sort((left, right) => right.priority - left.priority || left.id.localeCompare(right.id))[0] ?? null
}

export function createCustomSeasonalEvent(): SeasonalEvent {
  const startsAt = new Date()
  startsAt.setUTCHours(0, 0, 0, 0)
  const endsAt = new Date(startsAt)
  endsAt.setUTCDate(endsAt.getUTCDate() + 6)
  endsAt.setUTCHours(23, 59, 0, 0)
  const toLocalInputValue = (date: Date) => {
    const pad = (value: number) => value.toString().padStart(2, '0')
    return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}T${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`
  }
  return {
    id: `custom-${crypto.randomUUID()}`,
    title: 'Nouvel événement',
    kind: 'custom',
    enabled: true,
    forceActive: false,
    priority: 50,
    schedule: { type: 'once', startAt: toLocalInputValue(startsAt), endAt: toLocalInputValue(endsAt) },
    decorations: ['stars', 'confetti'],
    reward: { enabled: false, label: 'Récompense saisonnière', amount: 0 },
  }
}

export function isSeasonalEventList(value: unknown): value is SeasonalEvent[] {
  if (!Array.isArray(value) || value.length > 40) return false
  const ids = new Set<string>()
  return value.every((candidate) => {
    if (candidate === null || typeof candidate !== 'object') return false
    const event = candidate as SeasonalEvent
    if (typeof event.id !== 'string'
      || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(event.id)
      || ids.has(event.id)
      || typeof event.title !== 'string'
      || event.title.trim().length === 0
      || event.title.length > 80
      || !Object.hasOwn(SEASONAL_EVENT_KIND_LABELS, event.kind)
      || typeof event.enabled !== 'boolean'
      || typeof event.forceActive !== 'boolean'
      || !Number.isInteger(event.priority)
      || event.priority < -1000
      || event.priority > 1000
      || !Array.isArray(event.decorations)
      || event.decorations.length > SEASONAL_DECORATIONS.length
      || event.decorations.some((decoration) => !SEASONAL_DECORATIONS.some((candidateDecoration) => candidateDecoration.value === decoration))
      || new Set(event.decorations).size !== event.decorations.length
      || !event.schedule
      || !event.reward
      || typeof event.reward.enabled !== 'boolean'
      || typeof event.reward.label !== 'string'
      || event.reward.label.length > 120
      || typeof event.reward.amount !== 'number'
      || !Number.isFinite(event.reward.amount)
      || event.reward.amount < 0
      || event.reward.amount > 1_000_000_000) return false

    if (event.schedule.type === 'annual') {
      if (!/^\d{2}-\d{2}$/.test(event.schedule.startMonthDay)
        || !/^\d{2}-\d{2}$/.test(event.schedule.endMonthDay)) return false
      const start = createAnnualWindow(event.schedule, 2000)
      if (!start) return false
    } else if (event.schedule.type === 'easter') {
      if (!Number.isInteger(event.schedule.startOffsetDays)
        || event.schedule.startOffsetDays < -31
        || event.schedule.startOffsetDays > 31
        || !Number.isInteger(event.schedule.endOffsetDays)
        || event.schedule.endOffsetDays < event.schedule.startOffsetDays
        || event.schedule.endOffsetDays > 31) return false
    } else if (event.schedule.type === 'once') {
      if (typeof event.schedule.startAt !== 'string'
        || typeof event.schedule.endAt !== 'string'
        || !createOnceWindow(event.schedule)) return false
    } else if (event.schedule.type !== 'manual') return false

    ids.add(event.id)
    return true
  })
}
