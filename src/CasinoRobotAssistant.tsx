import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { createAfricanRoyalWarrior } from './AfricanRoyalWarrior'
import NoxRobotFigure from './NoxRobotFigure'

type Position = { left: number; top: number }
type RobotActions = {
  resize: (width: number, height: number, expanded: boolean) => void
  decompose: () => void
  reassemble: () => void
}

type RobotPartState = {
  object: THREE.Object3D
  position: THREE.Vector3
  rotation: THREE.Euler
  scale: THREE.Vector3
  direction: THREE.Vector3
  spin: THREE.Vector3
}

const ROBOT_SHATTER_DURATION_MS = 480
const PAPYRUS_REVEAL_DURATION_MS = 360
const PAPYRUS_VISIBLE_DURATION_MS = 5_000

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

export default function CasinoRobotAssistant({ initiallyOpen = false }: { initiallyOpen?: boolean }) {
  const [position, setPosition] = useState<Position | null>(null)
  const [isOpen, setIsOpen] = useState(initiallyOpen)
  const [isPaused, setIsPaused] = useState(false)
  const [isSceneReady, setIsSceneReady] = useState(false)
  const [renderUnavailable, setRenderUnavailable] = useState(false)
  const [showPapyrusFallback, setShowPapyrusFallback] = useState(initiallyOpen)

  const robotButtonRef = useRef<HTMLButtonElement>(null)
  const revealPanelRef = useRef<HTMLElement>(null)
  const revealTimerRef = useRef<number | null>(null)
  const miniCanvasRef = useRef<HTMLSpanElement>(null)
  const expandedCanvasRef = useRef<HTMLDivElement>(null)
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null)
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null)
  const actionsRef = useRef<RobotActions | null>(null)

  useEffect(() => () => {
    if (revealTimerRef.current !== null) window.clearTimeout(revealTimerRef.current)
  }, [])

  useEffect(() => {
    if (!initiallyOpen) return
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const papyrusDelay = reducedMotion
      ? 0
      : ROBOT_SHATTER_DURATION_MS + PAPYRUS_REVEAL_DURATION_MS
    revealTimerRef.current = window.setTimeout(() => {
      revealTimerRef.current = null
      actionsRef.current?.reassemble()
      setShowPapyrusFallback(false)
      setIsOpen(false)
      window.requestAnimationFrame(() => robotButtonRef.current?.focus())
    }, papyrusDelay + PAPYRUS_VISIBLE_DURATION_MS)
    return () => {
      if (revealTimerRef.current !== null) window.clearTimeout(revealTimerRef.current)
    }
  }, [initiallyOpen])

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

    function failScene(message: string, error?: unknown) {
      console.error(message, error)
      renderer.dispose()
      rendererRef.current = null
      cameraRef.current = null
      actionsRef.current = null
      const errorTimer = window.setTimeout(() => setRenderUnavailable(true), 0)
      return () => window.clearTimeout(errorTimer)
    }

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

    let robot: THREE.Group
    try {
      robot = createAfricanRoyalWarrior()
    } catch (error) {
      return failScene('Unable to build the NOX robot model:', error)
    }
    scene.add(robot)

    const shadowCanvas = document.createElement('canvas')
    shadowCanvas.width = 128
    shadowCanvas.height = 128
    const shadowContext = shadowCanvas.getContext('2d')
    if (!shadowContext) {
      return failScene('Canvas 2D context is unavailable for the NOX robot shadow.')
    }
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
      canvas.height = 576
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Canvas 2D context is unavailable for the papyrus.')
      const points: Array<[number, number]> = []
      for (let index = 0; index <= 40; index++) points.push([30 + index * (964 / 40), 30 + Math.random() * 10])
      for (let index = 1; index <= 24; index++) points.push([994 - Math.random() * 10, 30 + index * (516 / 24)])
      for (let index = 1; index <= 40; index++) points.push([994 - index * (964 / 40), 546 - Math.random() * 10])
      for (let index = 1; index < 24; index++) points.push([30 + Math.random() * 10, 546 - index * (516 / 24)])
      context.beginPath()
      points.forEach(([x, y], index) => {
        if (index === 0) context.moveTo(x, y)
        else context.lineTo(x, y)
      })
      context.closePath()
      const parchment = context.createLinearGradient(0, 0, 1024, 576)
      parchment.addColorStop(0, '#f2e8cc')
      parchment.addColorStop(0.5, '#ecdfbd')
      parchment.addColorStop(1, '#e4d3a9')
      context.fillStyle = parchment
      context.fill()

      context.fillStyle = '#766342'
      context.textAlign = 'center'
      context.textBaseline = 'middle'
      context.font = 'italic 58px Georgia, serif'
      context.fillText('Créateur', 512, 258)
      const creator = 'AMOUAN.Kossi.Abel.Israel'
      let fontSize = 76
      do {
        context.font = `bold ${fontSize}px Georgia, serif`
        fontSize -= 2
      } while (context.measureText(creator).width > 840 && fontSize > 20)
      context.fillText(creator, 512, 374)

      const group = new THREE.Group()
      const texture = new THREE.CanvasTexture(canvas)
      textures.add(texture)
      group.add(new THREE.Mesh(
        new THREE.PlaneGeometry(5.4, 3.04),
        new THREE.MeshBasicMaterial({ map: texture, transparent: true, alphaTest: 0.5 }),
      ))
      return group
    }

    let papyrus: THREE.Group
    try {
      papyrus = createPapyrus()
    } catch (error) {
      return failScene('Unable to create the NOX papyrus:', error)
    }
    papyrus.visible = false
    scene.add(papyrus)

    let phase: 'assembled' | 'breaking' | 'revealing' | 'reassembling' = 'assembled'
    let phaseStartedAt = 0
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
    const robotParts: RobotPartState[] = robot.children.map((object, index) => {
      const direction = object.position.clone().sub(new THREE.Vector3(0, 1.45, 0))
      if (direction.lengthSq() < 0.01) {
        direction.set(Math.cos(index * 1.7), 0.4, Math.sin(index * 1.7))
      }
      direction.normalize()
      return {
        object,
        position: object.position.clone(),
        rotation: object.rotation.clone(),
        scale: object.scale.clone(),
        direction,
        spin: new THREE.Vector3((index % 3) - 1, ((index + 1) % 3) - 1, (index % 5) - 2),
      }
    })

    function restoreRobotParts() {
      robotParts.forEach((part) => {
        part.object.position.copy(part.position)
        part.object.rotation.copy(part.rotation)
        part.object.scale.copy(part.scale)
      })
    }

    function easeOutCubic(progress: number) {
      return 1 - (1 - progress) ** 3
    }

    function drawFrame(time: number) {
      const seconds = time * 0.001
      const delta = Math.min(Math.max((time - lastFrame) * 0.001, 0), 0.05)
      lastFrame = time
      const motion = reducedMotion.matches ? 0 : 1

      if (phase === 'assembled') {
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

      if (phase === 'breaking') {
        const progress = Math.min(1, (time - phaseStartedAt) / ROBOT_SHATTER_DURATION_MS)
        const eased = easeOutCubic(progress)
        robotParts.forEach((part) => {
          part.object.position.copy(part.position).addScaledVector(part.direction, eased * 1.15)
          part.object.rotation.set(
            part.rotation.x + part.spin.x * eased,
            part.rotation.y + part.spin.y * eased,
            part.rotation.z + part.spin.z * eased,
          )
          part.object.scale.copy(part.scale).multiplyScalar(Math.max(0.04, 1 - eased))
        })
        if (progress === 1) {
          robot.visible = false
          shadow.visible = false
          papyrus.visible = true
          papyrus.scale.setScalar(0.08)
          phase = 'revealing'
          phaseStartedAt = time
        }
      }

      if (phase === 'revealing') {
        const progress = Math.min(1, (time - phaseStartedAt) / PAPYRUS_REVEAL_DURATION_MS)
        papyrus.position.set(cameraTarget.x, cameraTarget.y, cameraTarget.z + 0.3)
        papyrus.rotation.y = theta
        papyrus.scale.setScalar(0.08 + easeOutCubic(progress) * 0.92)
        cameraDistance = camera.aspect < 0.8 ? 9 : 5.4
      } else if (phase === 'reassembling') {
        const progress = Math.min(1, (time - phaseStartedAt) / ROBOT_SHATTER_DURATION_MS)
        const eased = easeOutCubic(progress)
        papyrus.position.set(cameraTarget.x, cameraTarget.y, cameraTarget.z + 0.3)
        papyrus.rotation.y = theta
        papyrus.scale.setScalar(1 - eased)
        robot.visible = true
        robotParts.forEach((part) => {
          part.object.position.copy(part.position).addScaledVector(part.direction, (1 - eased) * 1.15)
          part.object.rotation.set(
            part.rotation.x + part.spin.x * (1 - eased),
            part.rotation.y + part.spin.y * (1 - eased),
            part.rotation.z + part.spin.z * (1 - eased),
          )
          part.object.scale.copy(part.scale).multiplyScalar(Math.max(0.04, eased))
        })
        if (progress === 1) {
          restoreRobotParts()
          robot.visible = true
          shadow.visible = true
          papyrus.visible = false
          phase = 'assembled'
          cameraDistance = baseDistance
        }
      } else if (phase === 'assembled') {
        papyrus.position.set(cameraTarget.x, cameraTarget.y, cameraTarget.z + 0.3)
        papyrus.rotation.y = theta
      } else {
        papyrus.position.set(cameraTarget.x, cameraTarget.y, cameraTarget.z + 0.3)
        papyrus.rotation.y = theta
        cameraDistance = camera.aspect < 0.8 ? 9 : 5.4
      }

      if (phase === 'assembled') cameraDistance += (baseDistance - cameraDistance) * 0.08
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
      if (phase !== 'assembled') return
      phase = 'breaking'
      phaseStartedAt = performance.now()
      cameraTarget.set(robotPosition.x, 1.75, robotPosition.z)
      targetLook.copy(cameraTarget)
      cameraDistance = camera.aspect < 0.8 ? 10 : 5.4
      if (reducedMotion.matches) {
        phase = 'revealing'
        phaseStartedAt = performance.now() - PAPYRUS_REVEAL_DURATION_MS
        robot.visible = false
        shadow.visible = false
        papyrus.visible = true
        papyrus.scale.setScalar(1)
        renderer.setAnimationLoop(null)
        render()
      } else {
        renderer.setAnimationLoop(drawFrame)
      }
    }

    function reassemble() {
      if (phase === 'assembled') return
      if (reducedMotion.matches) {
        restoreRobotParts()
        robot.visible = true
        shadow.visible = true
        papyrus.visible = false
        papyrus.scale.setScalar(1)
        phase = 'assembled'
        cameraDistance = baseDistance
        renderer.setAnimationLoop(null)
        render()
        return
      }
      phase = 'reassembling'
      phaseStartedAt = performance.now()
      robot.visible = true
      papyrus.visible = true
      renderer.setAnimationLoop(drawFrame)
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
      reassemble,
    }

    const sceneReadyTimer = window.setTimeout(() => setIsSceneReady(true), 0)

    const handleContextLost = (event: Event) => {
      event.preventDefault()
      console.error('The NOX robot WebGL context was lost.')
      renderer.setAnimationLoop(null)
      renderer.domElement.hidden = true
      setRenderUnavailable(true)
    }
    const handleContextRestored = () => {
      renderer.domElement.hidden = false
      setRenderUnavailable(false)
      updateAnimationLoop()
    }
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost)
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored)

    function updateAnimationLoop() {
      if (reducedMotion.matches && phase === 'breaking') {
        phase = 'revealing'
        phaseStartedAt = performance.now() - PAPYRUS_REVEAL_DURATION_MS
        robot.visible = false
        shadow.visible = false
        papyrus.visible = true
        papyrus.scale.setScalar(1)
      } else if (reducedMotion.matches && phase === 'reassembling') {
        restoreRobotParts()
        robot.visible = true
        shadow.visible = true
        papyrus.visible = false
        phase = 'assembled'
        cameraDistance = baseDistance
      }

      if (reducedMotion.matches || document.hidden) {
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
      window.clearTimeout(sceneReadyTimer)
      document.removeEventListener('visibilitychange', updateAnimationLoop)
      reducedMotion.removeEventListener('change', updateAnimationLoop)
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost)
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored)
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
    if (!position || isOpen || isPaused) return
    if (window.matchMedia('(max-width: 700px)').matches) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const timer = window.setTimeout(() => setPosition(randomRobotPosition()), 7_000)

    return () => window.clearTimeout(timer)
  }, [position, isOpen, isPaused])

  function closeReveal() {
    if (revealTimerRef.current !== null) {
      window.clearTimeout(revealTimerRef.current)
      revealTimerRef.current = null
    }
    actionsRef.current?.reassemble()
    setShowPapyrusFallback(false)
    setIsOpen(false)
    window.requestAnimationFrame(() => robotButtonRef.current?.focus())
  }

  useEffect(() => {
    if (!isOpen) return
    const panel = revealPanelRef.current
    panel?.focus()
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Tab') {
        event.preventDefault()
        panel?.focus()
        return
      }
      if (event.key !== 'Escape') return
      closeReveal()
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [isOpen])

  function handleRobotClick() {
    if (revealTimerRef.current !== null) window.clearTimeout(revealTimerRef.current)
    setIsOpen(true)
    const actions = actionsRef.current
    if (actions) actions.decompose()
    else setShowPapyrusFallback(true)
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const papyrusDelay = reducedMotion
      ? 0
      : ROBOT_SHATTER_DURATION_MS + PAPYRUS_REVEAL_DURATION_MS
    revealTimerRef.current = window.setTimeout(
      closeReveal,
      papyrusDelay + PAPYRUS_VISIBLE_DURATION_MS,
    )
  }

  return (
    <>
      <section
        ref={revealPanelRef}
        className="casino-assistant-panel"
        id="casino-assistant-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Secret révélé par NOX"
        tabIndex={-1}
        hidden={!isOpen}
      >
        <div className="casino-assistant-scene-wrap">
          <div ref={expandedCanvasRef} className="casino-assistant-scene">
            {renderUnavailable || showPapyrusFallback ? (
              <div className="casino-assistant-papyrus-fallback">
                <span>Créateur</span>
                <strong>AMOUAN.Kossi.Abel.Israel</strong>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      <div
        className="casino-assistant-float"
        hidden={isOpen}
        style={position ? { left: position.left, top: position.top, right: 'auto', bottom: 'auto' } : undefined}
      >
        <button
          ref={robotButtonRef}
          type="button"
          className="casino-assistant-toggle"
          aria-label="Cliquer sur le robot NOX pour révéler son papyrus."
          onClick={handleRobotClick}
          onPointerEnter={() => setIsPaused(true)}
          onPointerLeave={() => setIsPaused(false)}
          onFocus={(event) => setIsPaused(event.currentTarget.matches(':focus-visible'))}
          onBlur={() => setIsPaused(false)}
        >
          <span ref={miniCanvasRef} className="casino-assistant-robot" aria-hidden="true">
            {(!isSceneReady || renderUnavailable) && <NoxRobotFigure />}
          </span>
        </button>
      </div>
    </>
  )
}
