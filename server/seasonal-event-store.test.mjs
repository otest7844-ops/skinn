import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { createSeasonalEventStore, validateSeasonalEventConfiguration } from './seasonal-event-store.mjs'

const event = {
  id: 'halloween',
  title: 'Halloween',
  kind: 'halloween',
  enabled: true,
  forceActive: false,
  priority: 70,
  schedule: { type: 'annual', startMonthDay: '10-20', endMonthDay: '11-01' },
  decorations: ['pumpkins', 'bats'],
  reward: { enabled: false, label: 'Bonus d’Halloween', amount: 0 },
}

test('validates seasonal configurations and rejects impossible calendar dates', () => {
  assert.deepEqual(validateSeasonalEventConfiguration({ events: [event] }), { ok: true })
  assert.equal(validateSeasonalEventConfiguration({
    events: [{ ...event, schedule: { type: 'annual', startMonthDay: '02-30', endMonthDay: '03-01' } }],
  }).ok, false)
  assert.equal(validateSeasonalEventConfiguration({
    events: [{ ...event, schedule: { type: 'once', startAt: '2026-02-30T12:00', endAt: '2026-03-01T12:00' } }],
  }).ok, false)
})

test('persists shared seasonal event configuration across store instances', () => {
  const directory = mkdtempSync(join(tmpdir(), 'chicago-seasonal-'))
  const databasePath = join(directory, 'events.sqlite')
  const firstStore = createSeasonalEventStore({ databasePath })
  try {
    let saved
    try {
      saved = firstStore.set([event])
      assert.deepEqual(firstStore.get(), saved)
    } finally {
      firstStore.close()
    }

    const secondStore = createSeasonalEventStore({ databasePath })
    try {
      assert.deepEqual(secondStore.get(), saved)
    } finally {
      secondStore.close()
    }
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})
