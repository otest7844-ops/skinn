import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

export type GalaxyStation = {
  id: string
  title: string
  image: string
  accent: string
}

type Props = {
  stations: GalaxyStation[]
  onSelectStation: (stationId: string) => void
}

type OrbitingStation = {
  root: THREE.Group
  radius: number
  phase: number
  inclination: number
  speed: number
}

function createEarthTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas 2D context is unavailable')

  const ocean = context.createLinearGradient(0, 0, canvas.width, canvas.height)
  ocean.addColorStop(0, '#0c5686')
  ocean.addColorStop(0.48, '#0b3970')
  ocean.addColorStop(1, '#061b48')
  context.fillStyle = ocean
  context.fillRect(0, 0, canvas.width, canvas.height)

  const continents = [
    [[0.055, 0.23], [0.085, 0.17], [0.13, 0.15], [0.16, 0.19], [0.205, 0.19], [0.24, 0.23], [0.29, 0.24], [0.305, 0.3], [0.275, 0.34], [0.255, 0.4], [0.22, 0.41], [0.2, 0.48], [0.16, 0.44], [0.14, 0.38], [0.1, 0.35], [0.085, 0.29]],
    [[0.265, 0.42], [0.31, 0.4], [0.34, 0.45], [0.365, 0.53], [0.35, 0.6], [0.335, 0.68], [0.31, 0.77], [0.29, 0.72], [0.28, 0.62], [0.255, 0.54], [0.25, 0.47]],
    [[0.435, 0.2], [0.47, 0.15], [0.51, 0.17], [0.535, 0.14], [0.57, 0.17], [0.6, 0.15], [0.645, 0.18], [0.68, 0.17], [0.72, 0.2], [0.77, 0.19], [0.82, 0.23], [0.86, 0.28], [0.835, 0.33], [0.79, 0.32], [0.76, 0.38], [0.72, 0.39], [0.69, 0.44], [0.64, 0.41], [0.62, 0.36], [0.58, 0.4], [0.55, 0.37], [0.51, 0.4], [0.48, 0.35], [0.445, 0.34], [0.42, 0.28]],
    [[0.47, 0.38], [0.52, 0.37], [0.56, 0.4], [0.585, 0.46], [0.57, 0.53], [0.55, 0.62], [0.52, 0.7], [0.495, 0.67], [0.48, 0.58], [0.46, 0.5], [0.455, 0.43]],
    [[0.78, 0.67], [0.82, 0.64], [0.86, 0.67], [0.88, 0.72], [0.855, 0.77], [0.81, 0.76], [0.79, 0.72]],
    [[0.34, 0.09], [0.37, 0.07], [0.39, 0.11], [0.38, 0.16], [0.35, 0.17]],
  ]

  for (const [index, points] of continents.entries()) {
    const land = context.createLinearGradient(0, index % 2 === 0 ? 70 : 150, 0, 410)
    land.addColorStop(0, '#9bb87b')
    land.addColorStop(0.45, '#557c4e')
    land.addColorStop(1, '#ad9c68')
    context.beginPath()
    points.forEach(([x, y], pointIndex) => {
      if (pointIndex === 0) context.moveTo(x * canvas.width, y * canvas.height)
      else context.lineTo(x * canvas.width, y * canvas.height)
    })
    context.closePath()
    context.fillStyle = land
    context.fill()
    context.strokeStyle = 'rgba(177, 221, 177, 0.26)'
    context.lineWidth = 2
    context.stroke()
  }

  let seed = 78421
  const random = () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
  for (let index = 0; index < 1400; index += 1) {
    const x = random() * canvas.width
    const y = random() * canvas.height
    context.fillStyle = random() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(4,13,35,0.055)'
    context.fillRect(x, y, 1 + random() * 2, 1 + random() * 2)
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  return texture
}

function createCloudTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas 2D context is unavailable')

  context.lineCap = 'round'
  context.lineJoin = 'round'
  const cloudBands = [
    [0.08, 0.26, 0.29, 0.19, 0.48, 0.31, 0.7, 0.24],
    [0.43, 0.48, 0.58, 0.42, 0.76, 0.52, 0.94, 0.44],
    [0.12, 0.69, 0.3, 0.62, 0.48, 0.73, 0.71, 0.66],
    [0.64, 0.14, 0.75, 0.2, 0.88, 0.13, 0.98, 0.17],
  ]
  for (const [index, band] of cloudBands.entries()) {
    const [x1, y1, x2, y2, x3, y3, x4, y4] = band
    context.beginPath()
    context.moveTo(x1 * canvas.width, y1 * canvas.height)
    context.bezierCurveTo(
      x2 * canvas.width,
      (y2 - 0.05) * canvas.height,
      x2 * canvas.width,
      (y2 + 0.07) * canvas.height,
      ((x2 + x3) / 2) * canvas.width,
      ((y2 + y3) / 2) * canvas.height,
    )
    context.bezierCurveTo(
      x3 * canvas.width,
      (y3 - 0.06) * canvas.height,
      x4 * canvas.width,
      (y4 + 0.04) * canvas.height,
      x4 * canvas.width,
      y4 * canvas.height,
    )
    context.strokeStyle = `rgba(236, 248, 255, ${index % 2 === 0 ? 0.42 : 0.27})`
    context.lineWidth = 13 + index * 3
    context.stroke()
    context.strokeStyle = 'rgba(255,255,255,0.16)'
    context.lineWidth = 4
    context.stroke()
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  return texture
}

function createNebulaTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas 2D context is unavailable')

  const glow = context.createRadialGradient(128, 128, 12, 128, 128, 128)
  glow.addColorStop(0, 'rgba(125, 91, 255, 0.38)')
  glow.addColorStop(0.38, 'rgba(84, 119, 255, 0.19)')
  glow.addColorStop(1, 'rgba(34, 50, 125, 0)')
  context.fillStyle = glow
  context.fillRect(0, 0, 256, 256)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function createStation(
  station: GalaxyStation,
  scene: THREE.Scene,
) {
  const root = new THREE.Group()
  root.userData.stationId = station.id
  scene.add(root)

  const accentMaterial = new THREE.MeshStandardMaterial({
    color: station.accent,
    metalness: 0.42,
    roughness: 0.3,
    emissive: station.accent,
    emissiveIntensity: 0.24,
  })
  const satelliteRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.035, 8, 36), accentMaterial)
  satelliteRing.position.z = -0.04
  root.add(satelliteRing)

  return root
}

export default function GalaxyScene({ stations, onSelectStation }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const overlayRef = useRef<HTMLDivElement>(null)
  const controlsRef = useRef<OrbitControls | null>(null)
  const [sceneError, setSceneError] = useState<{ stationKey: string; message: string } | null>(null)
  const stationKey = stations.map(({ id, image }) => `${id}:${image}`).join('|')

  useEffect(() => {
    const container = containerRef.current
    const canvas = canvasRef.current
    if (!container || !canvas) return

    let renderer: THREE.WebGLRenderer | null = null
    let controls: OrbitControls | null = null
    let resizeObserver: ResizeObserver | null = null
    let animationTime = 0
    const orbitingStations: OrbitingStation[] = []
    const asteroids: THREE.Mesh[] = []
    const overlayButtons = new Map(
      Array.from(overlayRef.current?.querySelectorAll<HTMLButtonElement>('[data-galaxy-station]') ?? [])
        .map((button) => [button.dataset.galaxyStation ?? '', button]),
    )

    try {
      const isMobile = window.matchMedia('(max-width: 700px), (pointer: coarse)').matches
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const scene = new THREE.Scene()
      scene.background = new THREE.Color('#070916')
      scene.fog = new THREE.FogExp2('#070916', 0.012)

      const width = Math.max(container.clientWidth, 1)
      const height = Math.max(container.clientHeight, 1)
      const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 120)
      camera.position.set(0, 0.45, isMobile ? 20.5 : 15.5)

      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: !isMobile,
        alpha: false,
        powerPreference: 'low-power',
      })
      renderer.setSize(width, height, false)
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.6))
      renderer.outputColorSpace = THREE.SRGBColorSpace
      renderer.toneMapping = THREE.ACESFilmicToneMapping
      renderer.toneMappingExposure = 1.04
      renderer.shadowMap.enabled = !isMobile
      renderer.shadowMap.type = THREE.PCFSoftShadowMap

      controls = new OrbitControls(camera, canvas)
      controls.enableDamping = true
      controls.dampingFactor = 0.055
      controls.enablePan = false
      controls.enableZoom = true
      controls.minDistance = isMobile ? 19 : 12.5
      controls.maxDistance = isMobile ? 24 : 20
      controls.rotateSpeed = 0.48
      controls.zoomSpeed = 0.55
      controls.minPolarAngle = Math.PI * 0.18
      controls.maxPolarAngle = Math.PI * 0.82
      controls.target.set(0, 0, 0)
      controlsRef.current = controls

      const ambientLight = new THREE.HemisphereLight(0x9bb7ff, 0x101324, 1.15)
      scene.add(ambientLight)
      const sunlight = new THREE.DirectionalLight(0xfff0d7, 3.2)
      sunlight.position.set(-7, 5, 8)
      sunlight.castShadow = !isMobile
      sunlight.shadow.mapSize.set(512, 512)
      sunlight.shadow.camera.near = 1
      sunlight.shadow.camera.far = 24
      sunlight.shadow.camera.left = -8
      sunlight.shadow.camera.right = 8
      sunlight.shadow.camera.top = 8
      sunlight.shadow.camera.bottom = -8
      scene.add(sunlight)
      const blueFill = new THREE.PointLight(0x4c8cff, 18, 30)
      blueFill.position.set(6, -2, -4)
      scene.add(blueFill)

      const earthGroup = new THREE.Group()
      earthGroup.rotation.z = 0.28
      scene.add(earthGroup)

      const earthMap = createEarthTexture()
      const earth = new THREE.Mesh(
        new THREE.SphereGeometry(1.65, 72, 64),
        new THREE.MeshStandardMaterial({
          map: earthMap,
          roughness: 0.9,
          metalness: 0.02,
          emissive: new THREE.Color('#07172b'),
          emissiveIntensity: 0.18,
        }),
      )
      earth.castShadow = true
      earth.receiveShadow = true
      earthGroup.add(earth)

      const cloudTexture = createCloudTexture()
      const clouds = new THREE.Mesh(
        new THREE.SphereGeometry(1.675, 64, 56),
        new THREE.MeshStandardMaterial({
          map: cloudTexture,
          transparent: true,
          opacity: 0.42,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      )
      earthGroup.add(clouds)

      const atmosphere = new THREE.Mesh(
        new THREE.SphereGeometry(1.74, 48, 40),
        new THREE.MeshBasicMaterial({
          color: 0x4caeff,
          side: THREE.BackSide,
          transparent: true,
          opacity: 0.19,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      )
      earthGroup.add(atmosphere)

      const starCount = isMobile ? 720 : 1350
      const starPositions = new Float32Array(starCount * 3)
      const starColors = new Float32Array(starCount * 3)
      for (let index = 0; index < starCount; index += 1) {
        const offset = index * 3
        starPositions[offset] = (Math.random() - 0.5) * 90
        starPositions[offset + 1] = (Math.random() - 0.5) * 60
        starPositions[offset + 2] = -Math.random() * 55 - 8
        const tint = Math.random()
        starColors[offset] = tint > 0.72 ? 0.62 : 0.8
        starColors[offset + 1] = tint > 0.72 ? 0.68 : 0.84
        starColors[offset + 2] = 1
      }
      const starGeometry = new THREE.BufferGeometry()
      starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3))
      starGeometry.setAttribute('color', new THREE.BufferAttribute(starColors, 3))
      const starMaterial = new THREE.PointsMaterial({
        size: isMobile ? 0.06 : 0.075,
        sizeAttenuation: true,
        vertexColors: true,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      })
      const stars = new THREE.Points(starGeometry, starMaterial)
      scene.add(stars)

      const nebulaTexture = createNebulaTexture()
      for (const [index, position] of [
        new THREE.Vector3(-5, 3, -9),
        new THREE.Vector3(6, -2, -12),
        new THREE.Vector3(0, 5, -18),
      ].entries()) {
        const nebula = new THREE.Sprite(new THREE.SpriteMaterial({
          map: nebulaTexture,
          color: index === 1 ? 0x668fff : 0x9a71ff,
          transparent: true,
          opacity: index === 2 ? 0.12 : 0.22,
          depthWrite: false,
        }))
        nebula.position.copy(position)
        nebula.scale.set(index === 2 ? 12 : 8, index === 2 ? 5 : 4, 1)
        scene.add(nebula)
      }

      const distantPlanets = [
        { position: new THREE.Vector3(-5.3, 2.8, -5), radius: 0.42, color: 0x9861c8 },
        { position: new THREE.Vector3(5.8, -2.4, -8), radius: 0.58, color: 0x447eae },
      ]
      for (const planet of distantPlanets) {
        const mesh = new THREE.Mesh(
          new THREE.SphereGeometry(planet.radius, 32, 24),
          new THREE.MeshStandardMaterial({
            color: planet.color,
            roughness: 0.82,
            metalness: 0.06,
            emissive: planet.color,
            emissiveIntensity: 0.1,
          }),
        )
        mesh.position.copy(planet.position)
        mesh.castShadow = true
        scene.add(mesh)
        const halo = new THREE.Mesh(
          new THREE.SphereGeometry(planet.radius * 1.08, 24, 20),
          new THREE.MeshBasicMaterial({
            color: planet.color,
            side: THREE.BackSide,
            transparent: true,
            opacity: 0.12,
            blending: THREE.AdditiveBlending,
          }),
        )
        halo.position.copy(planet.position)
        scene.add(halo)
      }

      const orbitMaterial = new THREE.LineBasicMaterial({
        color: 0x7d8ed5,
        transparent: true,
        opacity: 0.32,
      })
      const stationsPerOrbit = 8
      stations.forEach((station, index) => {
        const orbitIndex = Math.floor(index / stationsPerOrbit)
        const stationIndex = index % stationsPerOrbit
        const stationsInOrbit = Math.min(stationsPerOrbit, stations.length - orbitIndex * stationsPerOrbit)
        const radius = 3.55 + orbitIndex * 0.85
        const phase = (stationIndex / stationsInOrbit) * Math.PI * 2 + orbitIndex * Math.PI / stationsPerOrbit + 0.28
        const inclination = 0.36 + orbitIndex * 0.2
        if (stationIndex === 0) {
          const path = Array.from({ length: 128 }, (_, step) => {
            const angle = (step / 128) * Math.PI * 2
            return new THREE.Vector3(
              Math.cos(angle) * radius,
              Math.sin(angle) * radius * Math.sin(inclination),
              Math.sin(angle) * radius * Math.cos(inclination),
            )
          })
          const orbit = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(path), orbitMaterial)
          scene.add(orbit)
        }

        const root = createStation(station, scene)
        root.position.set(
          Math.cos(phase) * radius,
          Math.sin(phase * 0.8) * 0.42 + Math.sin(phase) * radius * Math.sin(inclination),
          Math.sin(phase) * radius * Math.cos(inclination),
        )
        root.rotation.y = -phase * 0.32
        orbitingStations.push({
          root,
          radius,
          phase,
          inclination,
          speed: 0.024 + (index % 3) * 0.008,
        })
      })

      const asteroidGeometry = new THREE.DodecahedronGeometry(0.09, 0)
      const asteroidMaterial = new THREE.MeshStandardMaterial({
        color: 0x75849a,
        roughness: 0.92,
        metalness: 0.12,
      })
      for (let index = 0; index < (isMobile ? 8 : 16); index += 1) {
        const angle = (index / (isMobile ? 8 : 16)) * Math.PI * 2
        const asteroid = new THREE.Mesh(asteroidGeometry, asteroidMaterial)
        asteroid.position.set(
          Math.cos(angle) * (5.4 + (index % 3) * 0.35),
          Math.sin(angle * 1.7) * 2.2,
          Math.sin(angle) * 3.6 - 1,
        )
        asteroid.scale.setScalar(0.55 + (index % 4) * 0.18)
        asteroid.rotation.set(angle, angle * 0.7, 0)
        scene.add(asteroid)
        asteroids.push(asteroid)
      }

      const raycaster = new THREE.Raycaster()
      const pointer = new THREE.Vector2()
      const stationWorldPosition = new THREE.Vector3()
      const projectedPosition = new THREE.Vector3()

      const clock = new THREE.Clock()
      controls.update()
      renderer.render(scene, camera)
      renderer.setAnimationLoop(() => {
        if (document.hidden) return
        const delta = Math.min(clock.getDelta(), 0.05)
        animationTime += delta

        if (!reducedMotion) {
          earth.rotation.y += delta * 0.035
          clouds.rotation.y += delta * 0.045
          stars.rotation.y += delta * 0.0015
          starMaterial.opacity = 0.82 + Math.sin(animationTime * 0.6) * 0.08
          orbitingStations.forEach(({ root, radius, phase, inclination, speed }) => {
            const angle = phase + animationTime * speed
            root.position.set(
              Math.cos(angle) * radius,
              Math.sin(angle * 0.8 + phase) * 0.42 + Math.sin(angle) * radius * Math.sin(inclination),
              Math.sin(angle) * radius * Math.cos(inclination),
            )
            root.rotation.y = -angle * 0.32
            root.position.y += Math.sin(animationTime * 0.7 + phase) * 0.06
          })
          asteroids.forEach((asteroid, index) => {
            asteroid.rotation.x += delta * (0.08 + (index % 3) * 0.015)
            asteroid.rotation.y += delta * 0.1
            asteroid.position.y += Math.sin(animationTime * 0.35 + index) * 0.0007
          })
        }

        controls?.update()
        camera.updateMatrixWorld()
        const containerWidth = container.clientWidth
        const containerHeight = container.clientHeight
        for (const { root } of orbitingStations) {
          const button = overlayButtons.get(String(root.userData.stationId))
          if (!button) continue

          root.getWorldPosition(stationWorldPosition)
          projectedPosition.copy(stationWorldPosition).project(camera)
          const distance = camera.position.distanceTo(stationWorldPosition)
          const projectedScale = containerHeight /
            (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * distance)
          const buttonWidth = THREE.MathUtils.clamp(projectedScale, 44, 60)
          const buttonHeight = buttonWidth * 1.25
          const onScreen =
            projectedPosition.z >= -1 &&
            projectedPosition.z <= 1 &&
            Math.abs(projectedPosition.x) <= 1 - buttonWidth / containerWidth &&
            Math.abs(projectedPosition.y) <= 1 - buttonHeight / containerHeight

          let visible = onScreen
          if (visible) {
            pointer.set(projectedPosition.x, projectedPosition.y)
            raycaster.setFromCamera(pointer, camera)
            const planetIntersection = raycaster.intersectObject(earth, false)[0]
            visible = !planetIntersection ||
              planetIntersection.distance >= camera.position.distanceTo(stationWorldPosition) - 0.08
          }

          button.style.left = `${(projectedPosition.x * 0.5 + 0.5) * containerWidth}px`
          button.style.top = `${(-projectedPosition.y * 0.5 + 0.5) * containerHeight}px`
          button.style.width = `${buttonWidth}px`
          button.style.zIndex = String(Math.round(1000 + (1 - projectedPosition.z) * 1000))
          button.style.visibility = visible ? 'visible' : 'hidden'

          if (visible) {
            button.style.setProperty('--station-depth', String(projectedPosition.z))
          }
        }
        renderer?.render(scene, camera)
      })

      const resize = () => {
        const nextWidth = Math.max(container.clientWidth, 1)
        const nextHeight = Math.max(container.clientHeight, 1)
        camera.aspect = nextWidth / nextHeight
        camera.updateProjectionMatrix()
        renderer?.setSize(nextWidth, nextHeight, false)
      }
      resizeObserver = new ResizeObserver(resize)
      resizeObserver.observe(container)
      window.addEventListener('resize', resize)
      container.dataset.galaxyReady = 'true'

      return () => {
        container.removeAttribute('data-galaxy-ready')
        resizeObserver?.disconnect()
        window.removeEventListener('resize', resize)
        renderer?.setAnimationLoop(null)
        controls?.dispose()
        controlsRef.current = null

        const geometries = new Set<THREE.BufferGeometry>()
        const materials = new Set<THREE.Material>()
        const textures = new Set<THREE.Texture>()
        scene.traverse((object) => {
          if (object instanceof THREE.Mesh || object instanceof THREE.Line || object instanceof THREE.Points || object instanceof THREE.Sprite) {
            geometries.add(object.geometry)
            const objectMaterials = Array.isArray(object.material) ? object.material : [object.material]
            objectMaterials.forEach((material) => {
              materials.add(material)
              const map = 'map' in material ? material.map : null
              if (map instanceof THREE.Texture) textures.add(map)
            })
          }
        })
        geometries.forEach((geometry) => geometry.dispose())
        textures.forEach((texture) => texture.dispose())
        materials.forEach((material) => material.dispose())
        renderer?.dispose()
      }
    } catch (error) {
      console.error('Unable to initialize the 3D galaxy scene.', error)
      setSceneError({
        stationKey,
        message: 'Le décor 3D ne peut pas démarrer sur cet appareil. Les images des jeux restent accessibles.',
      })
    }

    return () => {
      resizeObserver?.disconnect()
      controls?.dispose()
      renderer?.setAnimationLoop(null)
      renderer?.dispose()
    }
  }, [stations, stationKey])

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const controls = controlsRef.current
    if (!controls) return
    if (event.key === 'ArrowLeft') controls.rotateLeft(0.08)
    else if (event.key === 'ArrowRight') controls.rotateLeft(-0.08)
    else if (event.key === 'ArrowUp') controls.dollyIn(1.08)
    else if (event.key === 'ArrowDown') controls.dollyOut(1.08)
    else return
    event.preventDefault()
    controls.update()
  }

  const isSceneFailed = sceneError?.stationKey === stationKey

  return (
    <div
      ref={containerRef}
      className="cb-galaxy-canvas"
      role="group"
      aria-label="Scène spatiale 3D interactive"
      tabIndex={0}
      onKeyDown={handleKeyDown}
    >
      <canvas
        ref={canvasRef}
        aria-label="Terre et orbites en 3D. Faites glisser pour tourner, pincez ou utilisez la molette pour zoomer."
        role="img"
      />
      <div
        ref={overlayRef}
        className={`cb-galaxy-stations${isSceneFailed ? ' is-fallback' : ''}`}
        role="group"
        aria-label="Jeux en orbite"
      >
        {stations.map((station) => (
          <button
            key={station.id}
            type="button"
            className="cb-galaxy-station"
            data-galaxy-station={station.id}
            aria-label={`Ouvrir ${station.title}`}
            title={station.title}
            onClick={() => onSelectStation(station.id)}
            style={{
              borderColor: station.accent,
              boxShadow: `0 0 16px ${station.accent}55`,
            }}
          >
            {station.image ? (
              <img
                src={station.image}
                alt=""
                draggable={false}
                decoding="async"
                onError={(event) => {
                  event.currentTarget.parentElement?.setAttribute('data-artwork-missing', 'true')
                }}
              />
            ) : (
              <span className="cb-galaxy-wheel" aria-hidden="true" />
            )}
            <span className="cb-galaxy-station-title">{station.title}</span>
          </button>
        ))}
      </div>
      {isSceneFailed && (
        <p className="cb-galaxy-error" role="status">{sceneError.message}</p>
      )}
    </div>
  )
}
