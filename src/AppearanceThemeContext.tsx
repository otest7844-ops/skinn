import { createContext, useContext } from 'react'

export type AppearanceTheme = 'ios-dark' | 'ios-light'
export type AppearanceAccent = 'green' | 'red' | 'yellow' | 'blue' | 'orange' | 'earth'

export const APPEARANCE_THEME_STORAGE_KEY = 'chicago-appearance-theme-v8'
export const APPEARANCE_ACCENT_STORAGE_KEY = 'chicago-appearance-accent-v1'

export type AppearanceThemeContextValue = {
  appearanceTheme: AppearanceTheme
  setAppearanceTheme: (theme: AppearanceTheme) => void
  appearanceAccent: AppearanceAccent
  setAppearanceAccent: (accent: AppearanceAccent) => void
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

export function getStoredAppearanceAccent(): AppearanceAccent {
  if (typeof window === 'undefined') return 'green'

  const storedAccent = window.localStorage.getItem(APPEARANCE_ACCENT_STORAGE_KEY)
  if (storedAccent === 'red' || storedAccent === 'yellow' || storedAccent === 'blue'
    || storedAccent === 'orange' || storedAccent === 'earth') {
    return storedAccent
  }

  return 'green'
}

export function isAppearanceAccent(value: string): value is AppearanceAccent {
  return value === 'green' || value === 'red' || value === 'yellow'
    || value === 'blue' || value === 'orange' || value === 'earth'
}

export function useAppearanceTheme() {
  const context = useContext(AppearanceThemeContext)
  if (!context) {
    throw new Error('useAppearanceTheme must be used within AppearanceThemeProvider.')
  }
  return context
}
