const WALLPAPER_STYLE_ID = 'chicago-arcade-wallpaper'

export function applyGameWallpaper(frame: HTMLIFrameElement) {
  const gameDocument = frame.contentDocument
  if (!gameDocument?.head) {
    console.error('Unable to apply the game wallpaper because the game frame document is unavailable.')
    return
  }

  if (gameDocument.getElementById(WALLPAPER_STYLE_ID)) return

  const style = gameDocument.createElement('style')
  style.id = WALLPAPER_STYLE_ID
  style.textContent = `
    html, body {
      background-color: #f5ead1 !important;
      background-image: url('/images/game-parchment-pattern.png') !important;
      background-position: top left !important;
      background-repeat: repeat !important;
      background-size: auto !important;
    }
  `
  gameDocument.head.append(style)
}
