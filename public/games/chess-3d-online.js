(() => {
  const gameId = 'chess-3d'
  const originalMove = window.doMove
  const originalClick = window.click
  let online = false
  let paused = false
  let replaying = false
  let pending = false
  let slot = 0
  let turn = 'w'
  let appliedMoves = 0
  let latestMoves = []
  let latestState = null
  let replayTimer = 0

  const send = (type, payload = {}) => {
    if (!window.parent || window.parent === window) return
    window.parent.postMessage({ type: `${gameId}:${type}`, ...payload }, window.location.origin)
  }

  if (
    typeof originalMove !== 'function'
    || typeof originalClick !== 'function'
    || typeof window.chess3dSetOnline !== 'function'
    || typeof window.chess3dSetPending !== 'function'
  ) {
    send('bridge-error', { message: 'Le plateau d’échecs ne prend pas en charge le mode en ligne.' })
    return
  }

  function finishReplay() {
    const state = latestState
    window.chess3dSetPending(false)
    if (state?.status === 'finished' && typeof window.chess3dSetResult === 'function') {
      window.chess3dSetResult(state.winner)
    }
  }

  function applyMoves() {
    if (!online || paused || replayTimer || appliedMoves >= latestMoves.length) return
    const move = latestMoves[appliedMoves]
    replaying = true
    originalMove(move.from, move.to)
    replaying = false
    appliedMoves += 1
    pending = appliedMoves < latestMoves.length
    window.chess3dSetPending(pending)
    if (pending) {
      replayTimer = window.setTimeout(() => {
        replayTimer = 0
        applyMoves()
      }, 520)
    } else {
      finishReplay()
    }
  }

  window.doMove = (from, to) => {
    if (!online || replaying) return originalMove(from, to)
    if (paused || pending || replayTimer || appliedMoves < latestMoves.length
      || slot !== (turn === 'w' ? 0 : 1)) return
    pending = true
    send('input', { input: { from, to } })
  }

  window.click = (index) => {
    if (online && (paused || pending || replayTimer || appliedMoves < latestMoves.length || slot !== (turn === 'w' ? 0 : 1))) return
    return originalClick(index)
  }

  window.addEventListener('message', (event) => {
    if (event.source !== window.parent || event.origin !== window.location.origin) return
    const message = event.data
    if (!message || typeof message.type !== 'string' || !message.type.startsWith(`${gameId}:`)) return

    if (message.type === `${gameId}:enable`) {
      online = true
      paused = false
      slot = message.slot === 1 ? 1 : 0
      turn = 'w'
      appliedMoves = 0
      latestMoves = []
      latestState = null
      pending = false
      window.chess3dSetOnline(slot, message.names)
      window.chess3dSetPending(false)
      window.clearTimeout(replayTimer)
      replayTimer = 0
      return
    }

    if (message.type === `${gameId}:input-rejected`) {
      pending = false
      window.chess3dSetPending(false)
      return
    }

    if (message.type === `${gameId}:pause` || message.type === `${gameId}:resume`) {
      paused = message.type === `${gameId}:pause`
      if (!paused) applyMoves()
      return
    }

    if (message.type !== `${gameId}:state` || !message.state || !Array.isArray(message.state.moves)) return
    latestState = message.state
    turn = message.state.turn === 'b' ? 'b' : 'w'
    latestMoves = message.state.moves
    pending = appliedMoves < latestMoves.length
    window.chess3dSetPending(pending)
    if (!pending) finishReplay()
    applyMoves()
  })
})()
