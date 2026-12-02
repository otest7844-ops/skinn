(() => {
  const gameId = 'dino-duel'
  let online = false
  let slot = 0
  let reportTimer = 0

  function report() {
    const snapshot = window.__dino?.getOnlineSnapshot(slot)
    if (!online || !snapshot || window.parent === window) return
    window.parent.postMessage({ type: `${gameId}:input`, input: snapshot }, window.location.origin)
  }

  function setOnline(enabled) {
    online = enabled
    if (reportTimer) window.clearInterval(reportTimer)
    reportTimer = 0
    if (online) {
      reportTimer = window.setInterval(report, 120)
      report()
    }
  }

  window.addEventListener('keydown', (event) => {
    if (!online) return
    const localJump = slot === 0
      ? event.code === 'KeyZ' || event.code === 'KeyW'
      : event.code === 'ArrowUp' || event.code === 'KeyM'
    const gameKey = ['KeyZ', 'KeyW', 'ArrowUp', 'KeyM', 'Space', 'Enter', 'Escape'].includes(event.code)
    if (!gameKey) return
    event.preventDefault()
    event.stopImmediatePropagation()
    if (localJump && !event.repeat) window.__dino?.jump(slot)
  }, true)

  window.addEventListener('pointerdown', (event) => {
    if (!online || event.target !== window.__dino?.canvas) return
    event.preventDefault()
    event.stopImmediatePropagation()
    window.__dino?.jump(slot)
  }, true)

  window.addEventListener('message', (event) => {
    if (event.source !== window.parent || event.origin !== window.location.origin) return
    const message = event.data
    if (!message || typeof message.type !== 'string' || !message.type.startsWith(`${gameId}:`)) return

    if (message.type === `${gameId}:solo`) {
      setOnline(false)
      window.__dino?.startSolo()
    } else if (message.type === `${gameId}:local`) {
      setOnline(false)
      window.__dino?.startLocal()
    } else if (message.type === `${gameId}:enable`) {
      slot = message.slot === 1 ? 1 : 0
      window.__dino?.startOnline(slot, message.seed)
      setOnline(true)
    } else if (message.type === `${gameId}:state`) {
      window.__dino?.applyOnlineState(message.state, slot)
    } else if (message.type === `${gameId}:pause` || message.type === `${gameId}:resume`) {
      window.__dino?.setPaused(message.type === `${gameId}:pause`)
    }
  })
})()
