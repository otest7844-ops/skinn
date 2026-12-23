(() => {
  let animationFrame = 0
  let syncTimeout = 0
  const standaloneDisplay = window.matchMedia('(display-mode: standalone)')

  const syncStandaloneMode = () => {
    const isStandalone = standaloneDisplay.matches || window.navigator.standalone === true
    document.documentElement.classList.toggle('pwa-standalone', isStandalone)
  }

  syncStandaloneMode()
  if (typeof standaloneDisplay.addEventListener === 'function') {
    standaloneDisplay.addEventListener('change', syncStandaloneMode)
  } else {
    standaloneDisplay.addListener(syncStandaloneMode)
  }
  window.addEventListener('pageshow', syncStandaloneMode)
  document.addEventListener('visibilitychange', syncStandaloneMode)

  const syncBackground = () => {
    animationFrame = 0
    const surfaces = [
      document.querySelector('.onboarding-screen'),
      document.querySelector('.auth-screen'),
      document.querySelector('.spider-intro'),
      document.querySelector('.cb-home-redesigned'),
      document.querySelector('.casino-lobby'),
      document.querySelector('.desktop-page'),
      document.querySelector('.desktop-page-content'),
      document.querySelector('.desktop-app-shell'),
      document.body,
    ].filter(Boolean)
    const surface = surfaces.find((element) => {
      const color = window.getComputedStyle(element).backgroundColor
      return color && color !== 'rgba(0, 0, 0, 0)'
    }) || document.body
    const color = window.getComputedStyle(surface).backgroundColor
    if (!color || color === 'rgba(0, 0, 0, 0)') return

    document.documentElement.style.setProperty('transition', 'none', 'important')
    document.body.style.setProperty('transition', 'none', 'important')
    document.documentElement.style.setProperty('--ios-page-background', color)
    document.documentElement.style.setProperty('background-color', color, 'important')
    document.body.style.setProperty('background-color', color, 'important')
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color)
  }

  const scheduleSync = () => {
    window.clearTimeout(syncTimeout)
    syncTimeout = window.setTimeout(() => {
      syncTimeout = 0
      if (!animationFrame) animationFrame = window.requestAnimationFrame(syncBackground)
    }, 50)
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', syncBackground, { once: true })
  } else {
    syncBackground()
  }

  const bodyObserver = new MutationObserver(scheduleSync)
  bodyObserver.observe(document.body, {
    attributes: true,
    attributeFilter: ['class', 'data-appearance-theme', 'data-paper-background', 'data-theme'],
  })
  const root = document.getElementById('root')
  const pageContentObserver = new MutationObserver(scheduleSync)
  let observedPageContent = null
  const observePageContent = () => {
    const pageContent = document.querySelector('.desktop-page-content')
    if (!pageContent || pageContent === observedPageContent) return
    pageContentObserver.disconnect()
    pageContentObserver.observe(pageContent, { childList: true })
    observedPageContent = pageContent
  }
  if (root) {
    const rootObserver = new MutationObserver(() => {
      observePageContent()
      scheduleSync()
    })
    rootObserver.observe(root, { childList: true, subtree: true })
    observePageContent()
  }
  observePageContent()
  document.addEventListener('transitionend', (event) => {
    const target = event.target
    if (
      event.propertyName === 'background-color'
      && target instanceof Element
      && target.matches('.cb-home-redesigned, .desktop-page, .desktop-page-content, .desktop-app-shell')
    ) {
      scheduleSync()
    }
  }, true)
  window.addEventListener('resize', scheduleSync, { passive: true })
  window.addEventListener('orientationchange', scheduleSync, { passive: true })
})()
