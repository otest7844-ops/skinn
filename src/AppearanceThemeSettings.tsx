import { Check } from 'lucide-react'
import type { AppearanceTheme } from './AppearanceThemeContext'

type AppearanceThemeSettingsProps = {
  selectedTheme: AppearanceTheme
  onSelect: (theme: AppearanceTheme) => void
}

const themeOptions: { id: AppearanceTheme; name: string; description: string }[] = [
  {
    id: 'ios-dark',
    name: 'Aventure nocturne',
    description: 'Bois sombre, parchemin chaud et accents dorés.',
  },
  {
    id: 'ios-light',
    name: 'Clair et lumineux',
    description: 'Surfaces blanches, texte sombre et accents verts.',
  },
]

export default function AppearanceThemeSettings({
  selectedTheme,
  onSelect,
}: AppearanceThemeSettingsProps) {
  return (
    <section className="appearance-theme-settings" aria-labelledby="appearance-theme-title">
      <div className="appearance-theme-settings-heading">
        <div>
          <h2 id="appearance-theme-title">Thème de l’application</h2>
          <p>Le changement est appliqué immédiatement et enregistré sur cet appareil.</p>
        </div>
      </div>
      <div className="appearance-theme-options">
        {themeOptions.map((option) => {
          const isSelected = selectedTheme === option.id
          return (
            <button
              type="button"
              key={option.id}
              className={`appearance-theme-option ${isSelected ? 'is-selected' : ''}`}
              data-theme-preview={option.id}
              aria-pressed={isSelected}
              onClick={() => onSelect(option.id)}
            >
              <span className="appearance-theme-preview" aria-hidden="true">
                <span className="appearance-theme-preview-topbar">
                  <i />
                  <i />
                  <i />
                </span>
                <span className="appearance-theme-preview-content">
                  <span className="appearance-theme-preview-heading" />
                  <span className="appearance-theme-preview-card">
                    <i />
                    <i />
                    <i />
                  </span>
                  <span className="appearance-theme-preview-actions">
                    <i />
                    <i />
                  </span>
                </span>
                <span className="appearance-theme-preview-nav">
                  <i />
                  <i />
                  <i />
                </span>
              </span>
              <span className="appearance-theme-option-copy">
                <span className="appearance-theme-option-title">
                  <strong>{option.name}</strong>
                  {isSelected && <span className="appearance-theme-current">Actuel</span>}
                </span>
                <span className="appearance-theme-option-description">{option.description}</span>
              </span>
              <span className="appearance-theme-selection" aria-hidden="true">
                {isSelected && <Check size={16} strokeWidth={2.5} />}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
