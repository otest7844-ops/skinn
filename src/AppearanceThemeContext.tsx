import { createContext, useContext } from 'react'

export type AppearanceTheme = 'classic' | 'casino-teal' | 'white-orange' | 'dark-gold'

export const APPEARANCE_THEME_STORAGE_KEY = 'chicago-appearance-theme-v2'

export type AppearanceThemeContextValue = {
  appearanceTheme: AppearanceTheme
  setAppearanceTheme: (theme: AppearanceTheme) => void
}

export const AppearanceThemeContext = createContext<AppearanceThemeContextValue | null>(null)

export function getStoredAppearanceTheme(): AppearanceTheme {
  const storedTheme = window.localStorage.getItem(APPEARANCE_THEME_STORAGE_KEY)
  return storedTheme === 'classic' || storedTheme === 'white-orange' || storedTheme === 'dark-gold'
    ? storedTheme
    : 'casino-teal'
}

export function useAppearanceTheme() {
  const context = useContext(AppearanceThemeContext)
  if (!context) {
    throw new Error('useAppearanceTheme must be used within AppearanceThemeProvider.')
  }
  return context
}
