import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createSuppliedRunMatch,
  tickSuppliedRunMatch,
  updateSuppliedRunMatch,
} from './supplied-run-games.mjs'

test('scores two supplied game runs and picks the higher score after both finish', () => {
  const state = createSuppliedRunMatch('piaf-plume', 1000)

  assert.equal(updateSuppliedRunMatch(state, 0, { progress: 50, score: 1200, finished: true }, 1400).ok, true)
  assert.equal(state.status, 'playing')
  assert.equal(state.winner, null)
  assert.equal(updateSuppliedRunMatch(state, 1, { progress: 75, score: 1400, finished: true }, 1400).ok, true)
  assert.equal(state.status, 'finished')
  assert.equal(state.winner, 1)
})

test('Kiko Quest finishes the room as soon as the first player reaches the flag', () => {
  const state = createSuppliedRunMatch('kiko-quest', 1000)
  const result = updateSuppliedRunMatch(state, 1, {
    progress: 100,
    score: 420,
    finished: true,
    position: { x: 420, y: 12, z: 1, done: true },
  }, 1400)

  assert.equal(result.ok, true)
  assert.equal(state.status, 'finished')
  assert.equal(state.winner, 1)
  assert.equal(state.completed[1], true)
  assert.equal(state.completed[0], false)
})

test('rejects invalid or regressing progress and caps client-reported scores', () => {
  const state = createSuppliedRunMatch('lave-montante', 1000)
  assert.equal(updateSuppliedRunMatch(state, 0, { progress: 70, score: 10, finished: false }, 1400).ok, true)
  assert.equal(updateSuppliedRunMatch(state, 0, { progress: 69, score: 11, finished: false }, 1800).ok, false)
  assert.equal(updateSuppliedRunMatch(state, 0, { progress: 80, score: 1_000_001, finished: false }, 1800).ok, false)
  assert.equal(updateSuppliedRunMatch(state, 1, { progress: 1, score: 1, finished: false, extra: true }, 1800).ok, false)
})

test('shares bounded live player positions with the opponent', () => {
  const state = createSuppliedRunMatch('lave-montante', 1000)
  const position = { x: 2, y: 12, z: -6, vx: 1, vy: 3, vz: -2, bestY: 11, coins: 2, alive: true }
  assert.equal(updateSuppliedRunMatch(state, 0, {
    progress: 20, score: 17, finished: false, position,
  }, 1400).ok, true)
  assert.deepEqual(state.positions[0], position)
  assert.equal(updateSuppliedRunMatch(state, 1, {
    progress: 10, score: 8, finished: false, position: { x: 1001, y: 0, z: 0 },
  }, 1400).ok, false)
  assert.deepEqual(state.positions[1], null)
})

test('ends a supplied game run on its shared deadline and resolves the score', () => {
  const state = createSuppliedRunMatch('mirror-run', 1000)
  assert.equal(updateSuppliedRunMatch(state, 0, { progress: 40, score: 8, finished: false }, 1400).ok, true)
  assert.equal(updateSuppliedRunMatch(state, 1, { progress: 40, score: 4, finished: false }, 1400).ok, true)
  assert.equal(tickSuppliedRunMatch(state, state.deadline - 1), false)
  assert.equal(tickSuppliedRunMatch(state, state.deadline), true)
  assert.equal(state.winner, 0)
  assert.deepEqual(state.completed, [true, true])
})

test('scores the cube room by first solution and validates its synchronized move history', () => {
  const state = createSuppliedRunMatch('cube-2x2-chrono', 1000)
  const makeInput = (moves, solved, finished) => ({
    progress: solved ? 100 : Math.min(99, moves.length),
    score: moves.length,
    finished,
    position: {
      x: moves.length, y: moves.length, z: 0, moves, solved,
      view: { theta: 1.5, phi: 1.1, zoom: 1.2 },
    },
  })

  assert.equal(updateSuppliedRunMatch(state, 0, makeInput(['R', "U'"], true, true), 1500).ok, true)
  assert.deepEqual(state.positions[0].view, { theta: 1.5, phi: 1.1, zoom: 1.2 })
  assert.equal(updateSuppliedRunMatch(state, 1, makeInput(['F'], false, false), 1600).ok, true)
  assert.equal(updateSuppliedRunMatch(state, 1, makeInput(['R'], false, false), 1700).ok, false)
  assert.equal(updateSuppliedRunMatch(state, 1, makeInput(['F', 'B'], true, true), 1800).ok, true)
  assert.equal(state.winner, 0)
})

test('breaks same-millisecond cube finish ties by accepted report order', () => {
  const state = createSuppliedRunMatch('cube-2x2-chrono', 1000)
  const completedCube = (moves) => ({
    progress: 100,
    score: moves.length,
    finished: true,
    position: { x: 2, y: 2, z: 0, moves, solved: true },
  })

  assert.equal(updateSuppliedRunMatch(state, 0, completedCube(['R', "U'"]), 1500).ok, true)
  assert.equal(updateSuppliedRunMatch(state, 1, completedCube(['F', 'B']), 1500).ok, true)
  assert.equal(state.winner, 0)
})

test('rejects invalid cube camera views', () => {
  const state = createSuppliedRunMatch('cube-2x2-chrono', 1000)
  const input = {
    progress: 0,
    score: 0,
    finished: false,
    position: {
      x: 0, y: 0, z: 0, moves: [], solved: false,
      view: { theta: Math.PI * 2, phi: 1, zoom: 1 },
    },
  }

  assert.equal(updateSuppliedRunMatch(state, 0, input, 1500).ok, false)
})
