import { useCallback, useLayoutEffect, useMemo, useState, type ReactNode } from 'react'
import {
  APPEARANCE_THEME_STORAGE_KEY,
  AppearanceThemeContext,
  getStoredAppearanceTheme,
  type AppearanceTheme,
} from './AppearanceThemeContext'

export default function AppearanceThemeProvider({ children }: { children: ReactNode }) {
  const [appearanceTheme, setAppearanceThemeState] = useState<AppearanceTheme>(getStoredAppearanceTheme)

  const setAppearanceTheme = useCallback((theme: AppearanceTheme) => {
    setAppearanceThemeState(theme)
  }, [])

  useLayoutEffect(() => {
    document.body.dataset.appearanceTheme = appearanceTheme
    window.localStorage.setItem(APPEARANCE_THEME_STORAGE_KEY, appearanceTheme)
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
