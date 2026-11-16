import { Music2, Volume2, VolumeX } from 'lucide-react'
import { useLocalization } from './useLocalization'
import { backgroundMusicPauseEvent, backgroundMusicPlayEvent, useAudioSettings } from './AudioSettingsContext'

export default function AudioSettingsControls() {
  const { t } = useLocalization()
  const {
    clickSoundsEnabled,
    setClickSoundsEnabled,
    musicPlaying,
    setMusicEnabled,
    musicAvailable,
  } = useAudioSettings()

  const toggleMusic = () => {
    if (musicPlaying) {
      setMusicEnabled(false)
      window.dispatchEvent(new Event(backgroundMusicPauseEvent))
    } else {
      setMusicEnabled(true)
      window.dispatchEvent(new Event(backgroundMusicPlayEvent))
    }
  }

  const musicLabel = musicPlaying ? t('music.pause') : t('music.play')
  const clickLabel = clickSoundsEnabled ? t('sound.disableClicks') : t('sound.enableClicks')

  return (
    <>
      <button
        type="button"
        data-audio-settings-control
        onClick={toggleMusic}
        aria-label={musicLabel}
        aria-pressed={musicPlaying}
        disabled={!musicAvailable}
      >
        <Music2 size={18} aria-hidden="true" />
        <span>{musicAvailable ? musicLabel : t('music.unavailable')}</span>
        <span className={`arcade-utility-check ${musicPlaying ? 'is-active' : ''}`} aria-hidden="true" />
      </button>
      <button
        type="button"
        data-audio-settings-control
        data-click-sound="off"
        onClick={() => setClickSoundsEnabled((enabled) => !enabled)}
        aria-label={clickLabel}
        aria-pressed={clickSoundsEnabled}
      >
        {clickSoundsEnabled
          ? <Volume2 size={18} aria-hidden="true" />
          : <VolumeX size={18} aria-hidden="true" />}
        <span>{clickLabel}</span>
        <span className={`arcade-utility-check ${clickSoundsEnabled ? 'is-active' : ''}`} aria-hidden="true" />
      </button>
    </>
  )
}
