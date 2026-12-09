(() => {
  const gameId = 'snake-ia'
  let online = false
  let slot = 0
  let reportTimer = 0

  function report() {
    if (!online || slot !== 0 || !window.__snake) return
    const snapshot = window.__snake.getSnapshot()
    window.parent.postMessage({ type: `${gameId}:state`, state: snapshot }, window.location.origin)
  }

  function setOnline(enabled) {
    online = enabled
    if (reportTimer) window.clearInterval(reportTimer)
    reportTimer = 0
    if (enabled && slot === 0) {
      reportTimer = window.setInterval(report, 120)
      report()
    }
  }

  window.addEventListener('keydown', (event) => {
    if (!online) return
    if (event.code === 'Space') {
      event.preventDefault()
      event.stopImmediatePropagation()
      return
    }
    const directions = {
      ArrowUp: 'u', KeyW: 'u', KeyZ: 'u',
      ArrowDown: 'd', KeyS: 'd',
      ArrowLeft: 'l', KeyA: 'l', KeyQ: 'l',
      ArrowRight: 'r', KeyD: 'r',
    }
    const direction = directions[event.code]
    if (!direction) return
    event.preventDefault()
    event.stopImmediatePropagation()
    if (!event.repeat) {
      window.__snake?.input(direction, slot)
    }
  }, true)

  window.addEventListener('message', (event) => {
    if (event.source !== window.parent || event.origin !== window.location.origin) return
    const message = event.data
    if (!message || typeof message.type !== 'string' || !message.type.startsWith(`${gameId}:`)) return
    if (message.type === `${gameId}:enable`) {
      slot = message.slot === 1 ? 1 : 0
      window.__snake?.startOnline(slot)
      setOnline(true)
    } else if (message.type === `${gameId}:state` && slot === 1) {
      window.__snake?.applySnapshot(message.state)
    } else if (message.type === `${gameId}:remote-input`) {
      if (slot === 0 && message.input?.direction) {
        window.__snake?.turn(message.input.direction, 1)
      }
    } else if (message.type === `${gameId}:solo`) {
      setOnline(false)
      window.__snake?.startSolo()
    } else if (message.type === `${gameId}:local`) {
      setOnline(false)
      window.__snake?.startLocal()
    } else if (message.type === `${gameId}:pause`) {
      window.__snake?.pause?.()
    } else if (message.type === `${gameId}:resume`) {
      window.__snake?.pause?.()
    }
  })
})()
