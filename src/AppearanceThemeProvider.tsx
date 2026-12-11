import { useCallback, useLayoutEffect, useMemo, useState, type ReactNode } from 'react'
import {
  APPEARANCE_THEME_STORAGE_KEY,
  AppearanceThemeContext,
  getStoredAppearanceTheme,
  type AppearanceTheme,
} from './AppearanceThemeContext'

function applyThemeToFrame(frame: HTMLIFrameElement, theme: AppearanceTheme) {
  const frameDocument = frame.contentDocument
  if (!frameDocument?.head || !frameDocument.body) return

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

  const setAppearanceTheme = useCallback((theme: AppearanceTheme) => {
    setAppearanceThemeState(theme)
  }, [])

  useLayoutEffect(() => {
    document.body.dataset.appearanceTheme = appearanceTheme
    window.localStorage.setItem(APPEARANCE_THEME_STORAGE_KEY, appearanceTheme)

    const applyToExistingFrames = () => {
      document.querySelectorAll('iframe').forEach((frame) => applyThemeToFrame(frame, appearanceTheme))
    }
    const onFrameLoad = (event: Event) => {
      if (event.target instanceof HTMLIFrameElement) {
        applyThemeToFrame(event.target, appearanceTheme)
      }
    }
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node instanceof HTMLIFrameElement) {
            applyThemeToFrame(node, appearanceTheme)
          } else if (node instanceof Element) {
            node.querySelectorAll('iframe').forEach((frame) => applyThemeToFrame(frame, appearanceTheme))
          }
        }
      }
    })

    observer.observe(document.getElementById('root') ?? document.body, { childList: true, subtree: true })
    document.addEventListener('load', onFrameLoad, true)
    applyToExistingFrames()

    return () => {
      observer.disconnect()
      document.removeEventListener('load', onFrameLoad, true)
    }
  }, [appearanceTheme])

  const value = useMemo(
    () => ({ appearanceTheme, setAppearanceTheme }),
    [appearanceTheme, setAppearanceTheme],
  )

  return (
    <AppearanceThemeContext.Provider value={value}>
      {children}
    </AppearanceThemeContext.Provider>
  )
}
