import { Moon, Sun } from 'lucide-react'
import { useAppearanceTheme } from './AppearanceThemeContext'

type Props = {
  className: string
}

export default function AppearanceThemeToggle({ className }: Props) {
  const { appearanceTheme, setAppearanceTheme } = useAppearanceTheme()
  const isLightTheme = appearanceTheme === 'ios-light'
  const label = isLightTheme ? 'Activer le thème aventure nocturne' : 'Activer le thème parchemin clair'

  return (
    <button
      type="button"
      className={className}
      aria-label={label}
      aria-pressed={isLightTheme}
      title={label}
      onClick={() => setAppearanceTheme(isLightTheme ? 'ios-dark' : 'ios-light')}
    >
      {isLightTheme ? <Moon size={18} aria-hidden="true" /> : <Sun size={18} aria-hidden="true" />}
      <span className="appearance-theme-toggle-label">Thème</span>
    </button>
  )
}
