import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  APPEARANCE_THEME_STORAGE_KEY,
  APPEARANCE_ACCENT_STORAGE_KEY,
  AppearanceThemeContext,
  getStoredAppearanceAccent,
  getStoredAppearanceTheme,
  type AppearanceAccent,
  type AppearanceTheme,
} from './AppearanceThemeContext'

function applyThemeToFrame(frame: HTMLIFrameElement, theme: AppearanceTheme) {
  const frameDocument = frame.contentDocument
  if (!frameDocument?.head || !frameDocument.body) return

  if (frame.dataset.preserveDocumentTheme === 'true') {
    if (frame.dataset.syncAppearanceTheme === 'true') {
      frameDocument.body.dataset.appearanceTheme = theme
    } else {
      frameDocument.body.removeAttribute('data-appearance-theme')
    }
    frameDocument.body.removeAttribute('data-chicago-game-theme')
    frameDocument.querySelector('link[data-chicago-fantasy-game-theme]')?.remove()
    return
  }

  frameDocument.body.dataset.appearanceTheme = theme
  frameDocument.body.dataset.chicagoGameTheme = 'true'
  if (frameDocument.querySelector('link[data-chicago-fantasy-game-theme]')) return

  const stylesheet = frameDocument.createElement('link')
  stylesheet.rel = 'stylesheet'
  stylesheet.href = '/games/chicago-fantasy-game-theme.css'
  stylesheet.dataset.chicagoFantasyGameTheme = 'true'
  frameDocument.head.append(stylesheet)
}

export default function AppearanceThemeProvider({ children }: { children: ReactNode }) {
  const [appearanceTheme, setAppearanceThemeState] = useState<AppearanceTheme>(getStoredAppearanceTheme)
  const [appearanceAccent, setAppearanceAccentState] = useState<AppearanceAccent>(getStoredAppearanceAccent)
  const appearanceThemeRef = useRef(appearanceTheme)

  const setAppearanceTheme = useCallback((theme: AppearanceTheme) => {
    setAppearanceThemeState(theme)
  }, [])

  const setAppearanceAccent = useCallback((accent: AppearanceAccent) => {
    setAppearanceAccentState(accent)
  }, [])

  useLayoutEffect(() => {
    appearanceThemeRef.current = appearanceTheme
    document.body.dataset.appearanceTheme = appearanceTheme
    document.body.dataset.theme = appearanceTheme
    document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
      ?.setAttribute('content', appearanceTheme === 'ios-light' ? '#ffffff' : '#08090d')
    window.localStorage.setItem(APPEARANCE_THEME_STORAGE_KEY, appearanceTheme)
  }, [appearanceTheme])

  useLayoutEffect(() => {
    document.body.dataset.appearanceAccent = appearanceAccent
    window.localStorage.setItem(APPEARANCE_ACCENT_STORAGE_KEY, appearanceAccent)
  }, [appearanceAccent])

  useEffect(() => {
    const frameUpdate = window.requestAnimationFrame(() => {
      document.querySelectorAll('iframe').forEach((frame) => applyThemeToFrame(frame, appearanceTheme))
    })
    return () => window.cancelAnimationFrame(frameUpdate)
  }, [appearanceTheme])

  useEffect(() => {
    const applyCurrentTheme = (frame: HTMLIFrameElement) => {
      applyThemeToFrame(frame, appearanceThemeRef.current)
    }
    const onFrameLoad = (event: Event) => {
      if (event.target instanceof HTMLIFrameElement) {
        applyCurrentTheme(event.target)
      }
    }
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node instanceof HTMLIFrameElement) {
            applyCurrentTheme(node)
          } else if (node instanceof Element) {
            node.querySelectorAll('iframe').forEach(applyCurrentTheme)
          }
        }
      }
    })

    observer.observe(document.getElementById('root') ?? document.body, { childList: true, subtree: true })
    document.addEventListener('load', onFrameLoad, true)
    document.querySelectorAll('iframe').forEach(applyCurrentTheme)

    return () => {
      observer.disconnect()
      document.removeEventListener('load', onFrameLoad, true)
    }
  }, [])

  const value = useMemo(
    () => ({ appearanceTheme, setAppearanceTheme, appearanceAccent, setAppearanceAccent }),
    [appearanceTheme, setAppearanceTheme, appearanceAccent, setAppearanceAccent],
  )

  return (
    <AppearanceThemeContext.Provider value={value}>
      {children}
    </AppearanceThemeContext.Provider>
  )
}
