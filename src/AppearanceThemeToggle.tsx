import { Moon, Palette, Sun } from 'lucide-react'
import { isAppearanceAccent, useAppearanceTheme } from './AppearanceThemeContext'

type Props = {
  className: string
  showAccentPicker?: boolean
}

export default function AppearanceThemeToggle({ className, showAccentPicker = true }: Props) {
  const { appearanceTheme, setAppearanceTheme, appearanceAccent, setAppearanceAccent } = useAppearanceTheme()
  const isLightTheme = appearanceTheme === 'ios-light'
  const label = isLightTheme ? 'Activer le thème aventure nocturne' : 'Activer le thème parchemin clair'

  return (
    <>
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
      {showAccentPicker && (
        <label className="appearance-accent-picker" title="Couleur d’accentuation">
          <Palette size={18} aria-hidden="true" />
          <span className="sr-only">Couleur d’accentuation</span>
          <select
            aria-label="Couleur d’accentuation"
            value={appearanceAccent}
            onChange={(event) => {
              const nextAccent = event.currentTarget.value
              if (isAppearanceAccent(nextAccent)) setAppearanceAccent(nextAccent)
            }}
          >
            <option value="green">Vert</option>
            <option value="red">Rouge</option>
            <option value="yellow">Jaune</option>
            <option value="blue">Bleu</option>
            <option value="orange">Orange</option>
            <option value="earth">Terre africaine</option>
          </select>
        </label>
      )}
    </>
  )
}
