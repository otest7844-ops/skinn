export const CLICK_COLOR_CELLS = 16
export const CLICK_COLOR_LIVES = 5

export function createClickColorMatch(now = Date.now()) {
  return {
    status: 'playing',
    cells: Array(CLICK_COLOR_CELLS).fill(null),
    expiresAt: Array(CLICK_COLOR_CELLS).fill(0),
    scores: [0, 0],
    lives: [CLICK_COLOR_LIVES, CLICK_COLOR_LIVES],
    level: 1,
    startedAt: now,
    nextSpawnAt: now + 150,
    winner: null,
  }
}

export function tickClickColorMatch(state, now = Date.now(), random = Math.random) {
  if (state.status !== 'playing') return

  for (let cell = 0; cell < state.cells.length; cell += 1) {
    if (state.expiresAt[cell] <= now) {
      state.cells[cell] = null
      state.expiresAt[cell] = 0
    }
  }

  const elapsedSeconds = Math.max(0, (now - state.startedAt) / 1000)
  state.level = 1 + Math.floor(elapsedSeconds / 10)
  if (now < state.nextSpawnAt) return

  const available = state.cells.flatMap((cell, index) => cell === null ? [index] : [])
  if (available.length === 0) {
    state.nextSpawnAt = now + Math.max(240, 700 - elapsedSeconds * 8)
    return
  }

  const roll = random()
  const count = Math.min(available.length, elapsedSeconds > 40 && roll < 0.2 ? 3 : roll < 0.55 ? 2 : 1)
  const redProbability = Math.min(0.68, 0.5 + elapsedSeconds * 0.004)
  const lifetime = Math.max(480, 1300 - elapsedSeconds * 12)

  for (let spawned = 0; spawned < count; spawned += 1) {
    const index = Math.floor(random() * available.length)
    const [cell] = available.splice(index, 1)
    state.cells[cell] = random() < redProbability ? 'r' : 'g'
    state.expiresAt[cell] = now + lifetime + random() * 250
  }
  state.nextSpawnAt = now + Math.max(240, 700 - elapsedSeconds * 8) + random() * 220
}

export function tapClickColorCell(state, slot, cell, now = Date.now()) {
  if (state.status !== 'playing') return { ok: false, error: 'La partie est terminée.' }
  if (!Number.isInteger(slot) || slot < 0 || slot > 1
    || !Number.isInteger(cell) || cell < 0 || cell >= CLICK_COLOR_CELLS) {
    return { ok: false, error: 'Case invalide.' }
  }

  const color = state.cells[cell]
  if (!color || state.expiresAt[cell] <= now) {
    state.cells[cell] = null
    state.expiresAt[cell] = 0
    return { ok: false, error: 'Cette case n’est plus disponible.' }
  }

  state.cells[cell] = null
  state.expiresAt[cell] = 0
  if (color === 'g') state.scores[slot] += 1
  else state.lives[slot] = Math.max(0, state.lives[slot] - 1)

  if (state.lives[slot] === 0) {
    state.status = 'finished'
    state.winner = 1 - slot
  }

  return { ok: true, color, finished: state.status === 'finished' }
}
