(() => {
  const gameId = 'kiko-quest'
  let online = false
  let slot = 0
  let reportTimer = 0
  const pointers = new Map()

  function report() {
    const snapshot = window.__kiko?.getOnlineSnapshot(slot)
    if (!online || !snapshot || window.parent === window) return
    window.parent.postMessage({ type: `${gameId}:input`, input: snapshot }, window.location.origin)
  }

  function setOnline(enabled) {
    online = enabled
    pointers.clear()
    if (reportTimer) window.clearInterval(reportTimer)
    reportTimer = 0
    if (online) {
      reportTimer = window.setInterval(report, 120)
      report()
    }
  }

  window.addEventListener('keydown', (event) => {
    if (!online) return
    if (window.__kiko?.handleOnlineKey(event.code, true)
      || ['Enter', 'Space', 'Escape', 'Digit1', 'Digit2', 'Numpad1', 'Numpad2'].includes(event.code)) {
      event.preventDefault()
      event.stopImmediatePropagation()
    }
  }, true)

  window.addEventListener('keyup', (event) => {
    if (!online) return
    if (window.__kiko?.handleOnlineKey(event.code, false)) {
      event.preventDefault()
      event.stopImmediatePropagation()
    }
  }, true)

  function startPointer(event, action) {
    if (!online || !action) return
    event.preventDefault()
    event.stopImmediatePropagation()
    pointers.set(event.pointerId, action)
    window.__kiko?.setOnlineAction(action, true)
  }

  window.addEventListener('pointerdown', (event) => {
    if (!online || !(event.target instanceof Element)) return
    const button = event.target.closest('.btn')
    if (button) {
      const actions = { left: 'left', right: 'right', jump: 'jump' }
      startPointer(event, actions[button.dataset.k])
      return
    }
    if (event.target === window.__kiko?.canvas) startPointer(event, 'jump')
  }, true)

  function releasePointer(event) {
    const action = pointers.get(event.pointerId)
    if (!action) return
    event.preventDefault()
    event.stopImmediatePropagation()
    pointers.delete(event.pointerId)
    window.__kiko?.setOnlineAction(action, false)
  }

  window.addEventListener('pointerup', releasePointer, true)
  window.addEventListener('pointercancel', releasePointer, true)

  window.addEventListener('message', (event) => {
    if (event.source !== window.parent || event.origin !== window.location.origin) return
    const message = event.data
    if (!message || typeof message.type !== 'string' || !message.type.startsWith(`${gameId}:`)) return

    if (message.type === `${gameId}:solo`) {
      setOnline(false)
      window.__kiko?.startSolo()
    } else if (message.type === `${gameId}:local`) {
      setOnline(false)
      window.__kiko?.startLocal()
    } else if (message.type === `${gameId}:enable`) {
      slot = message.slot === 1 ? 1 : 0
      window.__kiko?.startOnline(slot, message.seed)
      setOnline(true)
    } else if (message.type === `${gameId}:state`) {
      window.__kiko?.applyOnlineState(message.state, slot)
    } else if (message.type === `${gameId}:pause` || message.type === `${gameId}:resume`) {
      window.__kiko?.setPaused(message.type === `${gameId}:pause`)
    }
  })
})()
