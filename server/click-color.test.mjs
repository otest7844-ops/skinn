import assert from 'node:assert/strict'
import test from 'node:test'
import { createClickColorMatch, tapClickColorCell, tickClickColorMatch } from './click-color.mjs'

test('spawns server-owned color cells and removes expired cells', () => {
  const match = createClickColorMatch(1000)
  tickClickColorMatch(match, 1150, () => 0.9)
  assert.equal(match.cells.filter(Boolean).length, 1)
  assert.equal(match.cells.includes('g'), true)

  tickClickColorMatch(match, 3000, () => 0.9)
  assert.equal(match.cells.filter(Boolean).length, 1)
  assert.equal(match.expiresAt.filter((expiry) => expiry > 3000).length, 1)
})

test('scores green taps, removes red taps, and ends when a player loses all lives', () => {
  const match = createClickColorMatch(1000)
  match.cells[0] = 'g'
  match.expiresAt[0] = 2000
  assert.deepEqual(tapClickColorCell(match, 0, 0, 1500), { ok: true, color: 'g', finished: false })
  assert.deepEqual(match.scores, [1, 0])

  match.cells[1] = 'r'
  match.expiresAt[1] = 2000
  assert.equal(tapClickColorCell(match, 1, 1, 1500).ok, true)
  assert.deepEqual(match.lives, [5, 4])

  match.lives[0] = 1
  match.cells[2] = 'r'
  match.expiresAt[2] = 2000
  assert.equal(tapClickColorCell(match, 0, 2, 1500).finished, true)
  assert.equal(match.winner, 1)
  assert.equal(tapClickColorCell(match, 0, 2, 1500).ok, false)
})

test('rejects invalid and expired taps without awarding points', () => {
  const match = createClickColorMatch(1000)
  match.cells[0] = 'g'
  match.expiresAt[0] = 1200

  assert.equal(tapClickColorCell(match, 0, 0, 1200).ok, false)
  assert.equal(tapClickColorCell(match, 2, 0, 1100).ok, false)
  assert.equal(tapClickColorCell(match, 0, 16, 1100).ok, false)
  assert.deepEqual(match.scores, [0, 0])
})
