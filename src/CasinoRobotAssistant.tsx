import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Bot, X } from 'lucide-react'
import * as THREE from 'three'
import { getMultiplayerUrl } from './multiplayer-url'
import { createAfricanRoyalWarrior } from './AfricanRoyalWarrior'

type Position = { left: number; top: number }
type RobotActions = {
  resize: (width: number, height: number, expanded: boolean) => void
  decompose: () => void
}

function randomBetween(min: number, max: number) {
  return min + Math.random() * (max - min)
}

function getRobotBounds() {
  return window.matchMedia('(max-width: 700px)').matches
    ? { width: 124, height: 152 }
    : { width: 160, height: 200 }
}

function randomRobotPosition(): Position {
  const { width, height } = getRobotBounds()
  const maxLeft = Math.max(16, window.innerWidth - width - 16)
  const maxTop = Math.max(16, window.innerHeight - height - 16)
  const minTop = Math.min(136, maxTop)
  return {
    left: 16 + Math.random() * Math.max(0, maxLeft - 16),
    top: minTop + Math.random() * Math.max(0, maxTop - minTop),
  }
}

export default function CasinoRobotAssistant() {
  const [position, setPosition] = useState<Position | null>(null)
  const [isOpen, setIsOpen] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [isCodeOpen, setIsCodeOpen] = useState(false)
  const [code, setCode] = useState('')
  const [codeMessage, setCodeMessage] = useState('')
  const [isVerifying, setIsVerifying] = useState(false)
  const [hasBroken, setHasBroken] = useState(false)
  const [renderUnavailable, setRenderUnavailable] = useState(false)

  const robotButtonRef = useRef<HTMLButtonElement>(null)
  const revealCloseButtonRef = useRef<HTMLButtonElement>(null)
  const codeInputRef = useRef<HTMLInputElement>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const longPressTimerRef = useRef<number | null>(null)
  const suppressNextClickRef = useRef(false)
  const keyboardPressRef = useRef<string | null>(null)
  const miniCanvasRef = useRef<HTMLSpanElement>(null)
  const expandedCanvasRef = useRef<HTMLDivElement>(null)
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null)
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null)
  const actionsRef = useRef<RobotActions | null>(null)

  useEffect(() => () => {
    if (longPressTimerRef.current !== null) window.clearTimeout(longPressTimerRef.current)
  }, [])

  useEffect(() => {
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'low-power',
      })
    } catch (error) {
      console.warn('Casino assistant 3D rendering is unavailable:', error)
      const errorTimer = window.setTimeout(() => setRenderUnavailable(true), 0)
      return () => window.clearTimeout(errorTimer)
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
    renderer.setClearColor(0x000000, 0)
    renderer.domElement.style.width = '100%'
    renderer.domElement.style.height = '100%'
    renderer.domElement.style.touchAction = 'none'
    rendererRef.current = renderer

    const scene = new THREE.Scene()
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 50)
    camera.position.set(0, 1.9, 6.4)
    camera.lookAt(0, 1.75, 0)
    cameraRef.current = camera

    scene.add(new THREE.HemisphereLight(0xffe5b5, 0x39251c, 1))
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.45)
    keyLight.position.set(3, 5, 5)
    scene.add(keyLight)
    const frontFill = new THREE.PointLight(0xffd27a, 3.4, 12)
    frontFill.position.set(0, 2.7, 4.5)
    scene.add(frontFill)
    const rimLeft = new THREE.PointLight(0xff7b36, 1.8, 14)
    rimLeft.position.set(-4, 2.5, -3)
    scene.add(rimLeft)
    const rimRight = new THREE.PointLight(0xffffff, 1.6, 14)
    rimRight.position.set(4, 3, -3)
    scene.add(rimRight)

    const textures = new Set<THREE.Texture>()

    const robot = createAfricanRoyalWarrior()
    scene.add(robot)

    const shadowCanvas = document.createElement('canvas')
    shadowCanvas.width = 128
    shadowCanvas.height = 128
    const shadowContext = shadowCanvas.getContext('2d')
    if (!shadowContext) throw new Error('Canvas 2D context is unavailable for the robot shadow.')
    const shadowGradient = shadowContext.createRadialGradient(64, 64, 0, 64, 64, 64)
    shadowGradient.addColorStop(0, 'rgba(0,0,0,.6)')
    shadowGradient.addColorStop(1, 'rgba(0,0,0,0)')
    shadowContext.fillStyle = shadowGradient
    shadowContext.fillRect(0, 0, 128, 128)
    const shadowTexture = new THREE.CanvasTexture(shadowCanvas)
    textures.add(shadowTexture)
    const shadowMaterial = new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false,
    })
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), shadowMaterial)
    shadow.rotation.x = -Math.PI / 2
    shadow.position.y = 0.01
    scene.add(shadow)

    function createPapyrus() {
      const canvas = document.createElement('canvas')
      canvas.width = 1024
      canvas.height = 640
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Canvas 2D context is unavailable for the papyrus.')
      const points: Array<[number, number]> = []
      for (let index = 0; index <= 40; index++) points.push([30 + index * (964 / 40), 30 + Math.random() * 10])
      for (let index = 1; index <= 24; index++) points.push([994 - Math.random() * 10, 30 + index * (580 / 24)])
      for (let index = 1; index <= 40; index++) points.push([994 - index * (964 / 40), 610 - Math.random() * 10])
      for (let index = 1; index < 24; index++) points.push([30 + Math.random() * 10, 610 - index * (580 / 24)])
      context.beginPath()
      points.forEach(([x, y], index) => {
        if (index === 0) context.moveTo(x, y)
        else context.lineTo(x, y)
      })
      context.closePath()
      const parchment = context.createLinearGradient(0, 0, 1024, 640)
      parchment.addColorStop(0, '#e3cf9d')
      parchment.addColorStop(0.5, '#d3b97c')
      parchment.addColorStop(1, '#bf9f5f')
      context.fillStyle = parchment
      context.fill()

      context.fillStyle = '#3a2a12'
      context.textAlign = 'center'
      context.textBaseline = 'middle'
      context.font = 'italic 58px Georgia, serif'
      context.fillText('Créateur', 512, 270)
      const creator = 'AMOUAN.Kossi.Abel.Israel'
      let fontSize = 76
      do {
        context.font = `bold ${fontSize}px Georgia, serif`
        fontSize -= 2
      } while (context.measureText(creator).width > 840 && fontSize > 20)
      context.fillText(creator, 512, 370)

      const group = new THREE.Group()
      const texture = new THREE.CanvasTexture(canvas)
      textures.add(texture)
      group.add(new THREE.Mesh(
        new THREE.PlaneGeometry(3.2, 2),
        new THREE.MeshBasicMaterial({ map: texture, transparent: true, alphaTest: 0.5 }),
      ))
      return group
    }

    const papyrus = createPapyrus()
    papyrus.visible = false
    scene.add(papyrus)

    let broken = false
    let baseDistance = 5.3
    let cameraDistance = baseDistance
    let theta = 0.5
    let phi = 0.1
    let yaw = 0
    let lastFrame = 0
    let nextPathAt = 0
    const robotPosition = new THREE.Vector3()
    const targetPosition = new THREE.Vector3()
    const cameraTarget = new THREE.Vector3(0, 1.75, 0)
    const targetLook = new THREE.Vector3(0, 1.75, 0)

    function drawFrame(time: number) {
      const seconds = time * 0.001
      const delta = Math.min(Math.max((time - lastFrame) * 0.001, 0), 0.05)
      lastFrame = time
      const motion = reducedMotion.matches ? 0 : 1

      if (!broken) {
        if (motion && time >= nextPathAt) {
          targetPosition.set(randomBetween(-2.2, 2.2), randomBetween(0.15, 0.55), randomBetween(-1.3, 1.3))
          nextPathAt = time + randomBetween(1_200, 2_800)
        }
        const follow = 1 - Math.exp(-delta * 2.4)
        robotPosition.lerp(targetPosition, follow)
        const movementX = targetPosition.x - robotPosition.x
        const movementZ = targetPosition.z - robotPosition.z
        const speed = Math.hypot(movementX, movementZ) * 2.4
        const desiredYaw = speed > 0.3
          ? Math.atan2(movementX, movementZ)
          : Math.sin(seconds * 0.5) * 0.12 * motion
        const yawDelta = Math.atan2(Math.sin(desiredYaw - yaw), Math.cos(desiredYaw - yaw))
        yaw += yawDelta * Math.min(1, delta * 4)
        robot.rotation.set(Math.min(speed, 4) * 0.12 * Math.min(1, robotPosition.y / 0.6), yaw, 0, 'YXZ')
        robot.position.set(robotPosition.x, robotPosition.y + 0.04 + Math.sin(seconds * 1.6) * 0.05 * motion, robotPosition.z)
        shadow.position.set(robotPosition.x, 0.01, robotPosition.z)
        shadow.scale.setScalar(Math.max(0.4, 1 - robotPosition.y * 0.16))
        shadowMaterial.opacity = Math.max(0.3, 1 - robotPosition.y * 0.18)
      }

      if (broken) {
        papyrus.position.set(cameraTarget.x, 2.4, cameraTarget.z + 0.3)
        papyrus.rotation.y = theta
        cameraDistance = camera.aspect < 0.8 ? 9 : 5.4
      } else {
        cameraDistance += (baseDistance - cameraDistance) * 0.08
      }

      targetLook.set(robotPosition.x * 0.8, 1.8 + robotPosition.y * 0.35, robotPosition.z * 0.8)
      cameraTarget.lerp(targetLook, 0.08)
      const radius = cameraDistance
      const cosPhi = Math.cos(phi)
      camera.position.set(
        cameraTarget.x + radius * Math.sin(theta) * cosPhi,
        cameraTarget.y + radius * Math.sin(phi),
        cameraTarget.z + radius * Math.cos(theta) * cosPhi,
      )
      camera.lookAt(cameraTarget)
      renderer.render(scene, camera)
    }

    function render() {
      drawFrame(performance.now())
    }

    function decompose() {
      if (broken) return
      broken = true
      cameraTarget.set(robotPosition.x, 1.75, robotPosition.z)
      targetLook.copy(cameraTarget)
      robot.visible = false
      papyrus.visible = true
      papyrus.scale.setScalar(1)
      papyrus.position.set(cameraTarget.x, 2.4, cameraTarget.z + 0.3)
      papyrus.rotation.y = theta
      cameraDistance = camera.aspect < 0.8 ? 10 : 5.4
      renderer.setAnimationLoop(null)
      render()
    }

    actionsRef.current = {
      resize: (width, height, expanded) => {
        renderer.setSize(width, height, false)
        camera.aspect = width / height
        camera.updateProjectionMatrix()
        baseDistance = expanded
          ? (width / height < 0.8 ? 8.2 : 6.5)
          : (height < 160 ? 4.9 : 5.3)
        cameraDistance = baseDistance
        render()
      },
      decompose,
    }

    function updateAnimationLoop() {
      if (broken || reducedMotion.matches || document.hidden) {
        renderer.setAnimationLoop(null)
        render()
      } else {
        renderer.setAnimationLoop(drawFrame)
      }
    }
    document.addEventListener('visibilitychange', updateAnimationLoop)
    reducedMotion.addEventListener('change', updateAnimationLoop)
    updateAnimationLoop()

    return () => {
      document.removeEventListener('visibilitychange', updateAnimationLoop)
      reducedMotion.removeEventListener('change', updateAnimationLoop)
      renderer.setAnimationLoop(null)
      renderer.domElement.remove()
      renderer.dispose()
      const geometries = new Set<THREE.BufferGeometry>()
      const materials = new Set<THREE.Material>()
      scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return
        geometries.add(object.geometry)
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
          materials.add(material)
        }
      })
      geometries.forEach((geometry) => geometry.dispose())
      materials.forEach((material) => material.dispose())
      textures.forEach((texture) => texture.dispose())
      rendererRef.current = null
      cameraRef.current = null
      actionsRef.current = null
    }
  }, [])

  useEffect(() => {
    const renderer = rendererRef.current
    const camera = cameraRef.current
    const host = isOpen ? expandedCanvasRef.current : miniCanvasRef.current
    if (!renderer || !camera || !host) return

    const activeRenderer = renderer
    const activeCamera = camera
    const activeHost = host
    activeHost.appendChild(activeRenderer.domElement)
    activeRenderer.domElement.style.pointerEvents = 'none'
    activeRenderer.domElement.setAttribute('aria-label', 'Robot NOX animé.')

    function resize() {
      const width = Math.max(1, activeHost.clientWidth)
      const height = Math.max(1, activeHost.clientHeight)
      const actions = actionsRef.current
      if (actions) {
        actions.resize(width, height, isOpen)
        return
      }
      activeRenderer.setSize(width, height, false)
      activeCamera.aspect = width / height
      activeCamera.updateProjectionMatrix()
    }

    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize)
    observer?.observe(activeHost)
    if (!observer) window.addEventListener('resize', resize)
    resize()
    return () => {
      observer?.disconnect()
      if (!observer) window.removeEventListener('resize', resize)
    }
  }, [isOpen])

  useEffect(() => {
    function moveToBottomCorner() {
      const { width, height } = getRobotBounds()
      setPosition({
        left: Math.max(16, window.innerWidth - width - 16),
        top: Math.max(16, window.innerHeight - height - 16),
      })
    }

    moveToBottomCorner()
    window.addEventListener('resize', moveToBottomCorner)
    return () => window.removeEventListener('resize', moveToBottomCorner)
  }, [])

  useEffect(() => {
    if (!position || isOpen || isCodeOpen || isPaused) return
    if (window.matchMedia('(max-width: 700px)').matches) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const timer = window.setTimeout(() => setPosition(randomRobotPosition()), 7_000)

    return () => window.clearTimeout(timer)
  }, [position, isOpen, isCodeOpen, isPaused])

  useEffect(() => {
    if (!isOpen || isCodeOpen) return
    revealCloseButtonRef.current?.focus()
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Tab') {
        event.preventDefault()
        revealCloseButtonRef.current?.focus()
        return
      }
      if (event.key !== 'Escape') return
      setIsOpen(false)
      window.requestAnimationFrame(() => robotButtonRef.current?.focus())
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [isOpen, isCodeOpen])

  useEffect(() => {
    if (!isCodeOpen) return
    codeInputRef.current?.focus()
    function handleDialogKeys(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        closeCodeDialog()
      }
      if (event.key !== 'Tab' || !dialogRef.current) return
      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled])',
      ))
      if (focusable.length === 0) return
      const first = focusable.at(0)
      const last = focusable.at(-1)
      if (!first || !last) return
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', handleDialogKeys)
    return () => window.removeEventListener('keydown', handleDialogKeys)
  }, [isCodeOpen])

  function closeCodeDialog() {
    setIsCodeOpen(false)
    setCode('')
    setCodeMessage('')
    window.requestAnimationFrame(() => robotButtonRef.current?.focus())
  }

  function openCodeDialog() {
    setCode('')
    setCodeMessage('')
    setIsCodeOpen(true)
  }

  function startCodeLongPress() {
    if (longPressTimerRef.current !== null) window.clearTimeout(longPressTimerRef.current)
    longPressTimerRef.current = window.setTimeout(() => {
      suppressNextClickRef.current = true
      openCodeDialog()
      longPressTimerRef.current = null
    }, 650)
  }

  function endCodeLongPress() {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current)
      longPressTimerRef.current = null
    }
  }

  function handleRobotClick() {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false
      return
    }
    openCodeDialog()
  }

  async function submitCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isVerifying) return
    setIsVerifying(true)
    setCodeMessage('')
    try {
      const response = await fetch(`${getMultiplayerUrl()}/api/robot/verify-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      })
      const result = await response.json() as { ok?: boolean; error?: string }
      if (response.status === 401) {
        setCodeMessage('Code incorrect. Réessaie.')
        codeInputRef.current?.select()
        return
      }
      if (!response.ok || result.ok !== true) {
        setCodeMessage(result.error || 'Vérification impossible. Réessaie.')
        return
      }
      setIsCodeOpen(false)
      setCode('')
      setCodeMessage('')
      setHasBroken(true)
      actionsRef.current?.decompose()
      setIsOpen(true)
    } catch (error) {
      setCodeMessage(error instanceof Error
        ? `Vérification impossible : ${error.message}`
        : 'Vérification impossible. Réessaie.')
    } finally {
      setIsVerifying(false)
    }
  }

  return (
    <>
      <section
        className="casino-assistant-panel"
        id="casino-assistant-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Secret révélé par NOX"
        hidden={!isOpen}
      >
        <div className="casino-assistant-scene-wrap">
          <div ref={expandedCanvasRef} className="casino-assistant-scene">
            {renderUnavailable && <p className="casino-assistant-render-error">Le robot 3D n’est pas disponible sur cet appareil.</p>}
            <p className="casino-assistant-creator-credit">
              Créateur <strong>AMOUAN.Kossi.Abel.Israel</strong>
            </p>
          </div>
        </div>
        <button
          ref={revealCloseButtonRef}
          type="button"
          className="casino-assistant-reveal-close"
          aria-label="Fermer le secret"
          onClick={() => {
            setIsOpen(false)
            window.requestAnimationFrame(() => robotButtonRef.current?.focus())
          }}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </section>

      {isCodeOpen && (
        <div className="casino-assistant-modal-backdrop">
          <div
            ref={dialogRef}
            className="casino-assistant-code-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="casino-assistant-code-title"
            aria-describedby="casino-assistant-code-description"
          >
            <h2 id="casino-assistant-code-title">Code d’accès</h2>
            <p id="casino-assistant-code-description">Saisis le code pour révéler ce qui est caché à l’intérieur.</p>
            <form onSubmit={submitCode}>
              <label className="casino-assistant-code-label" htmlFor="casino-assistant-code">Code</label>
              <input
                ref={codeInputRef}
                id="casino-assistant-code"
                type="password"
                autoComplete="off"
                placeholder="Saisis le code"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                aria-invalid={Boolean(codeMessage)}
                disabled={isVerifying}
              />
              <p className="casino-assistant-code-message" role="alert">{codeMessage}</p>
              <div className="casino-assistant-code-actions">
                <button type="button" onClick={closeCodeDialog} disabled={isVerifying}>Annuler</button>
                <button type="submit" disabled={isVerifying || !code}>
                  {isVerifying ? 'Vérification…' : 'Valider'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div
        className="casino-assistant-float"
        hidden={isOpen}
        style={position ? { left: position.left, top: position.top, right: 'auto', bottom: 'auto' } : undefined}
      >
        <button
            ref={robotButtonRef}
            type="button"
            className="casino-assistant-toggle"
            aria-label="Ouvrir le secret de NOX et saisir le code d’accès."
            onClick={handleRobotClick}
            onPointerDown={(event) => {
              if (!event.isPrimary || event.button !== 0) return
              suppressNextClickRef.current = false
              startCodeLongPress()
            }}
            onPointerUp={endCodeLongPress}
            onPointerCancel={() => {
              endCodeLongPress()
              suppressNextClickRef.current = false
            }}
            onContextMenu={(event) => event.preventDefault()}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' && event.key !== ' ') return
              event.preventDefault()
              if (event.repeat) return
              keyboardPressRef.current = event.key
              suppressNextClickRef.current = false
              startCodeLongPress()
            }}
            onKeyUp={(event) => {
              if (keyboardPressRef.current !== event.key) return
              event.preventDefault()
              keyboardPressRef.current = null
              endCodeLongPress()
              if (!suppressNextClickRef.current) {
                suppressNextClickRef.current = true
                openCodeDialog()
              }
            }}
            onPointerEnter={() => setIsPaused(true)}
            onPointerLeave={() => {
              setIsPaused(false)
              endCodeLongPress()
            }}
            onFocus={(event) => setIsPaused(event.currentTarget.matches(':focus-visible'))}
            onBlur={() => {
              setIsPaused(false)
              endCodeLongPress()
              keyboardPressRef.current = null
            }}
          >
            <span ref={miniCanvasRef} className="casino-assistant-robot" aria-hidden="true">
              {(hasBroken || renderUnavailable) && <Bot size={48} />}
            </span>
        </button>
      </div>
    </>
  )
}
