(() => {
  let animationFrame = 0
  let syncTimeout = 0
  let navigationFrame = 0
  let syncedBackgroundColor = ''
  const standaloneDisplay = window.matchMedia('(display-mode: standalone)')
  const themeColorMeta = document.querySelector('meta[name="theme-color"]')
  const navigationOffsetProperty = '--ios-nav-viewport-offset'

  const syncNavigationPosition = () => {
    if (navigationFrame) return
    navigationFrame = window.requestAnimationFrame(() => {
      navigationFrame = 0
      const navigation = document.querySelector('.casino-home-bottom-nav')
      if (!navigation) return

      if (!document.documentElement.classList.contains('pwa-standalone')) {
        navigation.style.removeProperty(navigationOffsetProperty)
        return
      }

      const viewport = window.visualViewport
      const visibleBottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight
      const targetBottom = Math.max(visibleBottom, window.innerHeight, window.screen.height)
      const previousOffset = Number.parseFloat(
        navigation.style.getPropertyValue(navigationOffsetProperty),
      ) || 0
      const offset = targetBottom - navigation.getBoundingClientRect().bottom + previousOffset
      navigation.style.setProperty(navigationOffsetProperty, `${offset}px`)
    })
  }

  const syncStandaloneMode = () => {
    const isStandalone = standaloneDisplay.matches || window.navigator.standalone === true
    document.documentElement.classList.toggle('pwa-standalone', isStandalone)
    syncNavigationPosition()
  }

  syncStandaloneMode()
  if (typeof standaloneDisplay.addEventListener === 'function') {
    standaloneDisplay.addEventListener('change', syncStandaloneMode)
  } else {
    standaloneDisplay.addListener(syncStandaloneMode)
  }
  window.addEventListener('pageshow', syncStandaloneMode)
  document.addEventListener('visibilitychange', syncStandaloneMode)
  window.addEventListener('resize', syncNavigationPosition, { passive: true })
  window.addEventListener('orientationchange', syncNavigationPosition, { passive: true })
  window.visualViewport?.addEventListener('resize', syncNavigationPosition, { passive: true })
  window.visualViewport?.addEventListener('scroll', syncNavigationPosition, { passive: true })

  const syncBackground = () => {
    animationFrame = 0
    const surfaces = [
      document.querySelector('.onboarding-screen'),
      document.querySelector('.auth-screen'),
      document.querySelector('.battery-intro'),
      document.querySelector('.spider-intro'),
      document.querySelector('.cb-home-redesigned'),
      document.querySelector('.casino-lobby'),
      document.querySelector('.desktop-page'),
      document.querySelector('.desktop-page-content'),
      document.querySelector('.desktop-app-shell'),
      document.body,
    ]
    let color = ''
    for (const surface of surfaces) {
      if (!surface) continue
      const backgroundColor = window.getComputedStyle(surface).backgroundColor
      if (backgroundColor && backgroundColor !== 'rgba(0, 0, 0, 0)') {
        color = backgroundColor
        break
      }
    }
    if (!color || color === 'rgba(0, 0, 0, 0)') return
    if (
      color === syncedBackgroundColor
      && document.documentElement.style.getPropertyValue('--ios-page-background') === color
      && document.documentElement.style.getPropertyValue('background-color') === color
      && document.body.style.getPropertyValue('background-color') === color
      && (!themeColorMeta || themeColorMeta.content === color)
    ) return
    syncedBackgroundColor = color

    document.documentElement.style.setProperty('transition', 'none', 'important')
    document.body.style.setProperty('transition', 'none', 'important')
    document.documentElement.style.setProperty('--ios-page-background', color)
    document.documentElement.style.setProperty('background-color', color, 'important')
    document.body.style.setProperty('background-color', color, 'important')
    themeColorMeta?.setAttribute('content', color)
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
    rootObserver.observe(root, { childList: true })
    observePageContent()

    const navigationObserver = new MutationObserver((records) => {
      const navigationChanged = records.some((record) =>
        [...record.addedNodes, ...record.removedNodes].some((node) =>
          node instanceof Element
          && (node.matches('.casino-home-bottom-nav') || node.querySelector('.casino-home-bottom-nav')),
        ),
      )
      if (navigationChanged) syncNavigationPosition()
    })
    navigationObserver.observe(root, { childList: true, subtree: true })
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
