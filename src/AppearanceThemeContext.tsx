import { createContext, useContext } from 'react'

export type AppearanceTheme = 'ios-dark' | 'ios-light'

export const APPEARANCE_THEME_STORAGE_KEY = 'chicago-appearance-theme-v6'

export type AppearanceThemeContextValue = {
  appearanceTheme: AppearanceTheme
  setAppearanceTheme: (theme: AppearanceTheme) => void
}

export const AppearanceThemeContext = createContext<AppearanceThemeContextValue | null>(null)

export function getStoredAppearanceTheme(): AppearanceTheme {
  if (typeof window === 'undefined') return 'ios-dark'

  const storedTheme = window.localStorage.getItem(APPEARANCE_THEME_STORAGE_KEY)
  if (storedTheme === 'ios-dark' || storedTheme === 'ios-light') {
    return storedTheme
  }

  return 'ios-dark'
}

export function useAppearanceTheme() {
  const context = useContext(AppearanceThemeContext)
  if (!context) {
    throw new Error('useAppearanceTheme must be used within AppearanceThemeProvider.')
  }
  return context
}
