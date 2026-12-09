(() => {
  const engineError = /webgl|three(?:\.js)?|renderer|context/i

  function showWebglFallback() {
    if (document.getElementById('webgl-unavailable')) return
    const overlay = document.createElement('div')
    overlay.id = 'webgl-unavailable'
    overlay.setAttribute('role', 'alert')
    overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;overflow:auto;padding:24px;background:#f4e9cc;color:#302018;font:16px/1.5 system-ui,sans-serif'

    const panel = document.createElement('section')
    panel.style.cssText = 'width:min(100%,480px);padding:28px;border:1px solid #b79b6b;border-radius:20px;background:#fff8e9;box-shadow:0 14px 36px #3020182e;text-align:center'

    const heading = document.createElement('h1')
    heading.textContent = 'Le jeu 3D n’a pas pu démarrer'
    heading.style.cssText = 'margin:0 0 12px;font-size:clamp(22px,5vw,30px)'

    const message = document.createElement('p')
    message.textContent = 'Ce jeu nécessite WebGL. Activez l’accélération graphique de votre navigateur, puis rechargez la page.'
    message.style.margin = '0'

    const retry = document.createElement('button')
    retry.type = 'button'
    retry.textContent = 'Réessayer'
    retry.style.cssText = 'margin-top:20px;padding:12px 24px;border:1px solid #633719;border-radius:12px;background:linear-gradient(#f6c52f,#dfae32);color:#302018;font:700 15px system-ui,sans-serif;cursor:pointer'
    retry.addEventListener('click', () => window.location.reload())

    panel.append(heading, message, retry)
    overlay.append(panel)
    document.body.append(overlay)

  }

  window.showWebglFallback = showWebglFallback
  window.addEventListener('error', (event) => {
    const message = `${event.message || ''} ${event.error?.message || ''}`
    if (engineError.test(message)) showWebglFallback()
  }, true)
})()
