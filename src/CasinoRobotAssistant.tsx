import { useEffect, useRef, useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import * as THREE from 'three'
import { getMultiplayerUrl } from './multiplayer-url'

type Position = { left: number; top: number }
type RobotActions = {
  resize: (width: number, height: number, expanded: boolean) => void
  decompose: () => void
}

function randomBetween(min: number, max: number) {
  return min + Math.random() * (max - min)
}

function randomRobotPosition(): Position {
  const maxLeft = Math.max(16, window.innerWidth - 112)
  const maxTop = Math.max(16, window.innerHeight - 132)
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

    scene.add(new THREE.HemisphereLight(0xaab4d0, 0x222230, 0.7))
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.1)
    keyLight.position.set(3, 5, 5)
    scene.add(keyLight)
    const rimLeft = new THREE.PointLight(0x7a8cff, 2.2, 14)
    rimLeft.position.set(-4, 2.5, -3)
    scene.add(rimLeft)
    const rimRight = new THREE.PointLight(0xffffff, 1.6, 14)
    rimRight.position.set(4, 3, -3)
    scene.add(rimRight)

    const shell = new THREE.MeshStandardMaterial({ color: 0x0b0c0f, metalness: 0.75, roughness: 0.28 })
    const trim = new THREE.MeshStandardMaterial({ color: 0x1b1d24, metalness: 0.8, roughness: 0.38 })
    const visor = new THREE.MeshStandardMaterial({ color: 0x020203, metalness: 1, roughness: 0.08 })
    const eyeMaterial = new THREE.MeshBasicMaterial({ color: '#ffb347' })
    const coreMaterial = new THREE.MeshBasicMaterial({ color: 0xff8a1f })
    const flameMaterial = new THREE.MeshBasicMaterial({
      color: 0xffb347,
      transparent: true,
      opacity: 0.9,
    })
    const textures = new Set<THREE.Texture>()

    function addMesh(
      geometry: THREE.BufferGeometry,
      material: THREE.Material,
      parent: THREE.Object3D,
      x = 0,
      y = 0,
      z = 0,
    ) {
      const mesh = new THREE.Mesh(geometry, material)
      mesh.position.set(x, y, z)
      parent.add(mesh)
      return mesh
    }

    function sphere(radius: number) {
      return new THREE.SphereGeometry(radius, 32, 24)
    }

    function cylinder(top: number, bottom: number, height: number) {
      return new THREE.CylinderGeometry(top, bottom, height, 28)
    }

    const robot = new THREE.Group()
    const body = new THREE.Group()
    robot.add(body)
    scene.add(robot)

    for (const side of [-1, 1]) {
      const x = side * 0.3
      addMesh(new THREE.BoxGeometry(0.38, 0.15, 0.6), shell, body, x, 0.075, 0.08)
      addMesh(cylinder(0.1, 0.12, 0.6), trim, body, x, 0.5, 0)
      addMesh(sphere(0.14), shell, body, x, 0.85, 0)
      addMesh(cylinder(0.14, 0.12, 0.5), shell, body, x, 1.1, 0)
    }

    addMesh(cylinder(0.3, 0.3, 0.3), trim, body, 0, 1.42, 0)
    const torso = addMesh(sphere(1), shell, body, 0, 1.98, 0)
    torso.scale.set(0.64, 0.76, 0.46)
    addMesh(new THREE.BoxGeometry(0.5, 0.34, 0.05), trim, body, 0, 2, 0.43)
    const coreRing = addMesh(new THREE.TorusGeometry(0.12, 0.028, 16, 40), coreMaterial, body, 0, 2, 0.465)
    const coreDot = addMesh(sphere(0.065), coreMaterial, body, 0, 2, 0.465)

    addMesh(cylinder(0.1, 0.12, 0.22), trim, body, 0, 2.72, 0)

    const flames: THREE.Mesh[] = []
    const flameGeometry = new THREE.ConeGeometry(0.09, 0.5, 16)
    flameGeometry.rotateX(Math.PI)
    flameGeometry.translate(0, -0.25, 0)
    addMesh(new THREE.BoxGeometry(0.56, 0.12, 0.12), trim, body, 0, 2, -0.56)
    for (const side of [-1, 1]) {
      const x = side * 0.2
      addMesh(cylinder(0.13, 0.13, 0.8), trim, body, x, 1.95, -0.62)
      addMesh(new THREE.ConeGeometry(0.13, 0.3, 24), shell, body, x, 2.5, -0.62)
      addMesh(cylinder(0.136, 0.136, 0.08), coreMaterial, body, x, 2.2, -0.62)
      addMesh(cylinder(0.1, 0.15, 0.16), shell, body, x, 1.47, -0.62)
      flames.push(addMesh(flameGeometry, flameMaterial, body, x, 1.39, -0.62))
    }
    const fireLight = new THREE.PointLight(0xff8a1f, 1.4, 5)
    fireLight.position.set(0, 1.3, -0.8)
    body.add(fireLight)

    type Arm = { shoulder: THREE.Group; forearm: THREE.Group; side: number }
    function createArm(side: number): Arm {
      const shoulder = new THREE.Group()
      shoulder.position.set(side * 0.8, 2.4, 0)
      body.add(shoulder)
      addMesh(sphere(0.2), trim, shoulder)
      addMesh(cylinder(0.09, 0.08, 0.55), shell, shoulder, 0, -0.3, 0)
      const forearm = new THREE.Group()
      forearm.position.set(0, -0.6, 0)
      shoulder.add(forearm)
      addMesh(sphere(0.11), trim, forearm)
      addMesh(cylinder(0.08, 0.07, 0.5), shell, forearm, 0, -0.28, 0)
      addMesh(sphere(0.13), shell, forearm, 0, -0.6, 0)
      shoulder.rotation.z = side * 0.12
      forearm.rotation.x = -0.2
      return { shoulder, forearm, side }
    }
    const leftArm = createArm(-1)
    const rightArm = createArm(1)

    const head = new THREE.Group()
    head.position.set(0, 3.12, 0)
    body.add(head)
    const helmet = addMesh(sphere(1), shell, head)
    helmet.scale.set(0.64, 0.52, 0.54)
    const face = addMesh(sphere(1), visor, head, 0, 0, 0.27)
    face.scale.set(0.52, 0.34, 0.3)
    const eyes = new THREE.Group()
    eyes.position.set(0, 0.02, 0)
    head.add(eyes)
    const leftEye = addMesh(sphere(1), eyeMaterial, eyes, -0.2, 0, 0.54)
    const rightEye = addMesh(sphere(1), eyeMaterial, eyes, 0.2, 0, 0.54)
    for (const eye of [leftEye, rightEye]) eye.scale.set(0.085, 0.12, 0.05)

    for (const side of [-1, 1]) {
      const ear = addMesh(cylinder(0.15, 0.15, 0.14), trim, head, side * 0.64, 0, 0)
      ear.rotation.z = Math.PI / 2
      const earRing = addMesh(new THREE.TorusGeometry(0.09, 0.015, 12, 30), eyeMaterial, head, side * 0.72, 0, 0)
      earRing.rotation.y = Math.PI / 2
    }
    addMesh(cylinder(0.012, 0.012, 0.3), trim, head, 0.18, 0.62, 0)
    addMesh(sphere(0.045), eyeMaterial, head, 0.18, 0.79, 0)
    const headGlow = new THREE.PointLight(0xffb347, 0.9, 4)
    headGlow.position.set(0, 0, 0.9)
    head.add(headGlow)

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
    let baseDistance = 7.4
    let cameraDistance = baseDistance
    let theta = 0.5
    let phi = 0.1
    let yaw = 0
    let lastFrame = 0
    let nextPathAt = 0
    let nextBlink = 2
    let blinkAt = -1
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
        torso.scale.y = 0.76 + Math.sin(seconds * 1.6) * 0.01 * motion
        head.rotation.y += (-Math.sin(seconds * 0.5) * 0.12 * motion - head.rotation.y) * 0.08

        if (seconds > nextBlink) {
          blinkAt = seconds
          nextBlink = seconds + randomBetween(2.5, 5.5)
        }
        const blinkProgress = (seconds - blinkAt) / 0.16
        const blink = blinkProgress >= 0 && blinkProgress <= 1 ? Math.sin(blinkProgress * Math.PI) : 0
        leftEye.scale.y = rightEye.scale.y = 0.12 * (1 - 0.9 * blink)

        const pulse = 1 + Math.sin(seconds * 3) * 0.1 * motion
        coreRing.scale.setScalar(pulse)
        coreDot.scale.setScalar(pulse)
        rightArm.shoulder.rotation.z += (0.12 - rightArm.shoulder.rotation.z) * 0.1
        rightArm.forearm.rotation.z += (0 - rightArm.forearm.rotation.z) * 0.2
        rightArm.forearm.rotation.x += (-0.2 - rightArm.forearm.rotation.x) * 0.1
        leftArm.shoulder.rotation.z = -0.12 + Math.sin(seconds * 1.6) * 0.03 * motion

        flames.forEach((flame, index) => {
          const flicker = 0.9 + Math.sin(seconds * 13 + index) * 0.12 * motion
          flame.scale.set(0.9, flicker, 0.9)
        })
        fireLight.intensity = 0.9 + Math.sin(seconds * 11) * 0.3 * motion
      }

      if (broken) {
        papyrus.position.set(cameraTarget.x, 2.4, cameraTarget.z + 0.3)
        papyrus.rotation.y = theta
        cameraDistance = camera.aspect < 0.8 ? 10 : 5.4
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
        baseDistance = expanded ? (width / height < 0.8 ? 11 : 8.5) : 7.4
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
      setPosition({
        left: Math.max(16, window.innerWidth - 112),
        top: Math.max(16, window.innerHeight - 132),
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

    const timer = window.setTimeout(() => setPosition(randomRobotPosition()), 2_000)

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
    setPosition(randomRobotPosition())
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
        {!hasBroken && (
          <button
            ref={robotButtonRef}
            type="button"
            className="casino-assistant-toggle"
            aria-label="Déplacer NOX. Maintenir appuyé pour saisir le code secret."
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
                setPosition(randomRobotPosition())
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
            <span ref={miniCanvasRef} className="casino-assistant-robot" aria-hidden="true" />
          </button>
        )}
        {hasBroken && <span ref={miniCanvasRef} className="casino-assistant-robot" aria-hidden="true" hidden />}
      </div>
    </>
  )
}
