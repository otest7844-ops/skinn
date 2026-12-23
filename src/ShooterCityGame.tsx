import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js'
import './ShooterCityGame.css'

const modelPath = '/models/shooter-city/source/map.fbx'
const textureRoot = '/models/shooter-city/textures/'
const portalBuildingNames = [
  'Plane129', 'Plane140', 'Plane160', 'Plane122',
  'Plane188', 'Plane181', 'Plane121', 'Plane135',
  'Plane125', 'Plane184', 'Plane168', 'Plane164',
  'Plane167', 'Plane146', 'Plane119', 'Plane115',
]
const playerHeight = 1.72
const playerRadius = 0.3
const buildingFloorHeight = 2.7

type DoorPortal = {
  name: string
  position: THREE.Vector3
  normal: THREE.Vector3
  yaw: number
}

type BoxCollider = THREE.Box3

type Interior = {
  group: THREE.Group
  colliders: BoxCollider[]
}

type GameStatus = 'loading' | 'ready' | 'error'

export default function ShooterCityGame() {
  const viewportRef = useRef<HTMLDivElement>(null)
  const [status, setStatus] = useState<GameStatus>('loading')
  const [progress, setProgress] = useState<number | null>(null)
  const [locked, setLocked] = useState(false)
  const [insideBuilding, setInsideBuilding] = useState(false)
  const [prompt, setPrompt] = useState('WASD bouger · Souris regarder · E entrer · Espace sauter')

  useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return

    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#a8c3d0')
    scene.fog = new THREE.Fog('#a8c3d0', 100, 245)

    const camera = new THREE.PerspectiveCamera(68, 1, 0.05, 280)
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.1
    renderer.localClippingEnabled = true
    viewport.appendChild(renderer.domElement)

    scene.add(new THREE.HemisphereLight(0xe4f1ff, 0x51483e, 2.2))
    const sun = new THREE.DirectionalLight(0xffe4c4, 2.4)
    sun.position.set(-60, 100, 35)
    scene.add(sun)

    const player = createPlayer()
    scene.add(player.root)

    let model: THREE.Group | null = null
    let interior: Interior | null = null
    let portals: DoorPortal[] = []
    let worldColliders: BoxCollider[] = []
    let detailMeshes: Array<{ mesh: THREE.Mesh; distance: number; position: THREE.Vector3 }> = []
    let currentPortal: DoorPortal | null = null
    let isInside = false
    let yaw = 0
    let pitch = -0.08
    let verticalVelocity = 0
    let grounded = false
    let interactRequested = false
    let animationFrame = 0
    let frameCount = 0
    let lastPrompt = ''
    let disposed = false
    let lastFrameTime = performance.now()
    let lastDetailUpdate = 0

    const keys = new Set<string>()
    const lookTarget = new THREE.Vector3()
    const cameraOffset = new THREE.Vector3()
    const cameraPosition = new THREE.Vector3()
    const lookOffset = new THREE.Vector3(0, 1.18, 0)
    const yawAxis = new THREE.Vector3(0, 1, 0)
    const moveDirection = new THREE.Vector3()
    const forward = new THREE.Vector3()
    const right = new THREE.Vector3()
    const nextX = new THREE.Vector3()
    const nextZ = new THREE.Vector3()
    const interiorExitPoint = new THREE.Vector3(0, 0, 2.05)
    const groundClipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
    const manager = new THREE.LoadingManager()
    manager.setURLModifier((url) => resolveTextureUrl(url))

    const resize = () => {
      const width = viewport.clientWidth
      const height = viewport.clientHeight
      if (width === 0 || height === 0) return
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      renderer.setSize(width, height)
    }

    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(viewport)
    resize()

    const handlePointerLockChange = () => {
      setLocked(document.pointerLockElement === renderer.domElement)
    }
    const requestMouseLock = () => {
      if (document.pointerLockElement !== renderer.domElement) {
        void renderer.domElement.requestPointerLock().catch((error: unknown) => {
          console.error('Impossible de capturer la souris.', error)
        })
      }
    }
    const handleMouseMove = (event: MouseEvent) => {
      if (document.pointerLockElement !== renderer.domElement) return
      yaw -= event.movementX * 0.0022
      pitch = THREE.MathUtils.clamp(pitch - event.movementY * 0.0018, -0.45, 0.38)
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault()
      keys.add(event.code)
      if (event.code === 'KeyE' && !event.repeat) interactRequested = true
    }
    const handleKeyUp = (event: KeyboardEvent) => keys.delete(event.code)
    const clearKeys = () => keys.clear()

    renderer.domElement.addEventListener('click', requestMouseLock)
    document.addEventListener('pointerlockchange', handlePointerLockChange)
    document.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    window.addEventListener('blur', clearKeys)

    const loader = new FBXLoader(manager)
    loader.load(
      modelPath,
      (loadedModel) => {
        if (disposed) {
          disposeObjectTree(loadedModel)
          return
        }

        model = loadedModel
        const originalBounds = new THREE.Box3().setFromObject(model)
        const center = originalBounds.getCenter(new THREE.Vector3())
        model.scale.setScalar(0.01)
        model.position.copy(model.position.clone().sub(center).multiplyScalar(0.01))
        model.updateMatrixWorld(true)
        const road = findMeshByName(model, 'Plane033')
        const scaledBounds = new THREE.Box3().setFromObject(model)
        const groundLevel = road ? new THREE.Box3().setFromObject(road).min.y : scaledBounds.min.y
        model.position.y -= groundLevel
        model.updateMatrixWorld(true)
        alignBuildingBases(model)

        model.traverse((object) => {
          if (!(object instanceof THREE.Mesh)) return
          object.castShadow = false
          object.receiveShadow = false
          const bounds = new THREE.Box3().setFromObject(object)
          if (bounds.max.y < -0.05) {
            object.visible = false
            return
          }
          const size = bounds.getSize(new THREE.Vector3())
          const maxDimension = Math.max(size.x, size.y, size.z)
          if (size.y > 0.28 && size.x < 42 && size.z < 42 && size.y < 35) {
            worldColliders.push(bounds)
          }
          if (maxDimension < 0.75) {
            detailMeshes.push({
              mesh: object,
              distance: maxDimension,
              position: object.getWorldPosition(new THREE.Vector3()),
            })
          }
          const materials = Array.isArray(object.material) ? object.material : [object.material]
          materials.forEach((material) => {
            if ('map' in material && material.map) material.map.colorSpace = THREE.SRGBColorSpace
            if (bounds.min.y < -0.01) {
              material.clippingPlanes = [groundClipPlane]
              material.needsUpdate = true
            }
          })
        })

        scene.add(model)
        const alignedBounds = new THREE.Box3().setFromObject(model)
        const ground = new THREE.Mesh(
          new THREE.PlaneGeometry(alignedBounds.max.x - alignedBounds.min.x + 10, alignedBounds.max.z - alignedBounds.min.z + 10),
          new THREE.MeshStandardMaterial({ color: '#353a3c', roughness: 0.95 }),
        )
        ground.rotation.x = -Math.PI / 2
        ground.position.set(0, -0.08, 0)
        scene.add(ground)

        const preferredStart = findStartPosition(model, worldColliders)
        buildDoorPortals(model, preferredStart, (builtPortals) => {
          portals = builtPortals
        })
        const startPosition = findSafeStartPosition(preferredStart, worldColliders, portals)
        player.root.position.copy(startPosition)
        yaw = findInitialYaw(startPosition, portals)
        player.root.rotation.y = yaw
        interior = createInterior()
        interior.group.visible = false
        scene.add(interior.group)
        setProgress(null)
        setStatus('ready')
      },
      (event) => {
        if (event.lengthComputable && event.total > 0) setProgress((event.loaded / event.total) * 100)
      },
      (error) => {
        console.error('Impossible de charger la carte Shooter City.', error)
        if (!disposed) {
          setProgress(null)
          setStatus('error')
        }
      },
    )

    function updatePlayer(deltaTime: number) {
      if (!model || !interior) return

      const movingForward = keys.has('KeyW') || keys.has('ArrowUp')
      const movingBackward = keys.has('KeyS') || keys.has('ArrowDown')
      const movingLeft = keys.has('KeyA') || keys.has('ArrowLeft')
      const movingRight = keys.has('KeyD') || keys.has('ArrowRight')
      forward.set(-Math.sin(yaw), 0, -Math.cos(yaw))
      right.set(Math.cos(yaw), 0, -Math.sin(yaw))
      moveDirection.set(0, 0, 0)
      if (movingForward) moveDirection.add(forward)
      if (movingBackward) moveDirection.sub(forward)
      if (movingRight) moveDirection.add(right)
      if (movingLeft) moveDirection.sub(right)
      const isMoving = moveDirection.lengthSq() > 0
      if (isMoving) moveDirection.normalize()
      const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 5.4 : 3.25
      const travel = speed * deltaTime
      nextX.copy(player.root.position)
      nextX.x += moveDirection.x * travel
      nextZ.copy(player.root.position)
      nextZ.z += moveDirection.z * travel
      const colliders = isInside ? interior.colliders : worldColliders
      if (!isBlocked(nextX, colliders, player.root.position.y)) player.root.position.x = nextX.x
      if (!isBlocked(nextZ, colliders, player.root.position.y)) player.root.position.z = nextZ.z

      const onStairs = isInside
        && player.root.position.x > 0.5
        && player.root.position.x < 1.7
        && player.root.position.z > -1.65
        && player.root.position.z < 1.65
      const floorHeight = isInside
        ? onStairs
          ? THREE.MathUtils.clamp(((1.65 - player.root.position.z) / 3.3) * buildingFloorHeight, 0, buildingFloorHeight)
          : player.root.position.y > buildingFloorHeight * 0.55 ? buildingFloorHeight : 0
        : 0.04

      if (keys.has('Space') && grounded) {
        verticalVelocity = 6.2
        grounded = false
      }
      verticalVelocity -= 18 * deltaTime
      player.root.position.y += verticalVelocity * deltaTime
      if (player.root.position.y <= floorHeight) {
        player.root.position.y = floorHeight
        verticalVelocity = 0
        grounded = true
      }

      if (isMoving) player.root.rotation.y = yaw
      const walkPhase = performance.now() * 0.012
      for (let index = 0; index < player.legs.length; index++) {
        player.legs[index].rotation.x = isMoving ? Math.sin(walkPhase + index * Math.PI) * 0.55 : 0
        player.arms[index].rotation.x = isMoving ? Math.sin(walkPhase + index * Math.PI + Math.PI) * 0.38 : 0
      }

      if (interactRequested) {
        interactRequested = false
        if (isInside) {
          if (Math.hypot(player.root.position.x, player.root.position.z - interiorExitPoint.z) < 1.5 && currentPortal) {
            interior.group.visible = false
            model.visible = true
            isInside = false
            setInsideBuilding(false)
            player.root.position.copy(currentPortal.position).addScaledVector(currentPortal.normal, 0.65)
            player.root.position.y = 0.04
            yaw = currentPortal.yaw
            verticalVelocity = 0
          }
        } else {
          const nearestPortal = findNearestPortal(player.root.position, portals, 2.2)
          if (nearestPortal) {
            currentPortal = nearestPortal
            model.visible = false
            interior.group.visible = true
            isInside = true
            setInsideBuilding(true)
            player.root.position.set(0, 0.04, -0.3)
            yaw = 0
            pitch = -0.08
            verticalVelocity = 0
          }
        }
      }

      let nextPrompt = isInside
        ? 'WASD bouger · Souris regarder · Espace sauter'
        : 'WASD bouger · Souris regarder · Maj courir · Espace sauter'
      if (isInside && Math.hypot(player.root.position.x, player.root.position.z - interiorExitPoint.z) < 1.5) {
        nextPrompt = 'E · Sortir dans la rue'
      } else if (!isInside) {
        const nearby = findNearestPortal(player.root.position, portals, 2.2)
        if (nearby) nextPrompt = `E · Entrer dans ${nearby.name}`
      }
      if (nextPrompt !== lastPrompt) {
        lastPrompt = nextPrompt
        setPrompt(nextPrompt)
      }

      if (!isInside && frameCount - lastDetailUpdate > 12) {
        lastDetailUpdate = frameCount
        for (const detail of detailMeshes) {
          detail.mesh.visible = player.root.position.distanceTo(detail.position) < (detail.distance < 0.3 ? 65 : 100)
        }
      }

      cameraOffset.set(0, isInside ? 2.0 : 2.7, isInside ? 2.8 : 5.2).applyAxisAngle(yawAxis, yaw)
      cameraPosition.copy(player.root.position).add(cameraOffset)
      if (isInside) {
        cameraPosition.x = THREE.MathUtils.clamp(cameraPosition.x, -2.05, 2.05)
        cameraPosition.z = THREE.MathUtils.clamp(cameraPosition.z, -2.05, 2.05)
      }
      camera.position.lerp(cameraPosition, 1 - Math.exp(-8 * deltaTime))
      lookOffset.y = 1.18 + pitch * 2
      lookTarget.copy(player.root.position).add(lookOffset)
      camera.lookAt(lookTarget)
    }

    const render = () => {
      animationFrame = window.requestAnimationFrame(render)
      const now = performance.now()
      const deltaTime = Math.min((now - lastFrameTime) / 1000, 0.05)
      lastFrameTime = now
      frameCount++
      updatePlayer(deltaTime)
      renderer.render(scene, camera)
    }
    render()

    return () => {
      disposed = true
      window.cancelAnimationFrame(animationFrame)
      resizeObserver.disconnect()
      renderer.domElement.removeEventListener('click', requestMouseLock)
      document.removeEventListener('pointerlockchange', handlePointerLockChange)
      document.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
      window.removeEventListener('blur', clearKeys)
      if (document.pointerLockElement === renderer.domElement) document.exitPointerLock()
      if (model) disposeObjectTree(model)
      if (interior) disposeObjectTree(interior.group)
      disposeObjectTree(player.root)
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh && object.geometry) object.geometry.dispose()
        if (object instanceof THREE.Mesh) {
          const materials = Array.isArray(object.material) ? object.material : [object.material]
          materials.forEach((material) => material.dispose())
        }
      })
      renderer.dispose()
      if (viewport.contains(renderer.domElement)) viewport.removeChild(renderer.domElement)
    }
  }, [])

  function enterFullscreen() {
    const viewport = viewportRef.current
    if (viewport && !document.fullscreenElement) {
      void viewport.requestFullscreen().catch((error: unknown) => {
        console.error('Impossible de passer en plein écran.', error)
      })
    }
  }

  return (
    <main className="shooter-city-game">
      <div ref={viewportRef} className="shooter-city-game-viewport" />
      <header className="shooter-city-game-header">
        <a href="/shooter-city.html">← Carte 3D</a>
        <div>
          <span>EXPLORATION À LA TROISIÈME PERSONNE</span>
          <h1>Shooter City</h1>
        </div>
        <button type="button" onClick={() => void enterFullscreen()} aria-label="Plein écran">Plein écran</button>
      </header>
      {status === 'loading' && (
        <div className="shooter-city-loading" role="status" aria-live="polite">
          <strong>Chargement de la ville…</strong>
          <span>La carte 3D est volumineuse ; le premier chargement peut prendre un moment.</span>
          {progress !== null && <progress max="100" value={progress} aria-label="Chargement de la carte" />}
        </div>
      )}
      {status === 'error' && (
        <div className="shooter-city-error" role="alert">
          Impossible de charger la carte. Réessayez ou revenez à l’aperçu 3D.
        </div>
      )}
      {status === 'ready' && (
        <>
          <div className="shooter-city-crosshair" aria-hidden="true" />
          <button
            className={`shooter-city-lock${locked ? ' is-locked' : ''}`}
            type="button"
            onClick={() => {
              const canvas = viewportRef.current?.querySelector('canvas')
              if (canvas && document.pointerLockElement !== canvas) {
                void canvas.requestPointerLock().catch((error: unknown) => {
                  console.error('Impossible de capturer la souris.', error)
                })
              }
            }}
          >
            {locked ? 'Souris capturée · Échap pour libérer' : 'Cliquer pour jouer et regarder à la souris'}
          </button>
          <div className={`shooter-city-prompt${insideBuilding ? ' is-inside' : ''}`} role="status" aria-live="polite">
            {prompt}
          </div>
          <a className="shooter-city-back" href="/shooter-city.html">Quitter la partie</a>
        </>
      )}
    </main>
  )
}

function resolveTextureUrl(url: string) {
  const originalFilename = decodeURIComponent(url.split(/[\\/]/).pop() ?? '')
  const lowercase = originalFilename.toLowerCase()
  let filename: string | null = null

  if (lowercase.endsWith('.jpg')) {
    filename = `${originalFilename.slice(0, -4)}.jpeg`
  } else if (/^\d+_/.test(lowercase)) {
    filename = `Без названия${originalFilename}`
  } else if (lowercase === 'texture_pbr_20250901 (1).png') {
    filename = 'texture_pbr_20250901.png'
  } else if (/\.(?:png|jpe?g)$/i.test(originalFilename)) {
    filename = originalFilename
  }

  return filename ? `${textureRoot}${encodeURIComponent(filename)}` : url
}

function createPlayer() {
  const root = new THREE.Group()
  const bodyMaterial = new THREE.MeshStandardMaterial({ color: '#236b74', roughness: 0.72 })
  const pantsMaterial = new THREE.MeshStandardMaterial({ color: '#202938', roughness: 0.82 })
  const skinMaterial = new THREE.MeshStandardMaterial({ color: '#b77e5b', roughness: 0.8 })
  const shoeMaterial = new THREE.MeshStandardMaterial({ color: '#17191e', roughness: 0.9 })
  const legs: THREE.Mesh[] = []
  const arms: THREE.Mesh[] = []

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 0.55, 4, 8), bodyMaterial)
  torso.position.y = 1.05
  root.add(torso)

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8), skinMaterial)
  head.position.y = 1.62
  root.add(head)

  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.62, 3, 7), pantsMaterial)
    leg.position.set(side * 0.13, 0.45, 0)
    root.add(leg)
    legs.push(leg)
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.32), shoeMaterial)
    shoe.position.set(side * 0.13, 0.09, -0.07)
    root.add(shoe)

    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.48, 3, 7), bodyMaterial)
    arm.position.set(side * 0.31, 1.04, 0)
    arm.rotation.z = side * -0.12
    root.add(arm)
    arms.push(arm)
  }

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.38, 16),
    new THREE.MeshBasicMaterial({ color: '#10171b', transparent: true, opacity: 0.42, depthWrite: false }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.015
  root.add(shadow)
  root.traverse((object) => {
    if (object instanceof THREE.Mesh) object.frustumCulled = true
  })
  return { root, legs, arms }
}

function findMeshByName(model: THREE.Group, name: string) {
  let match: THREE.Mesh | null = null
  model.traverse((object) => {
    if (!match && object.name === name && object instanceof THREE.Mesh) match = object
  })
  return match
}

function alignBuildingBases(model: THREE.Group) {
  model.updateMatrixWorld(true)
  for (const object of model.children) {
    if (!(object instanceof THREE.Mesh) || !object.parent) continue
    const bounds = new THREE.Box3().setFromObject(object)
    const size = bounds.getSize(new THREE.Vector3())
    if (Math.max(size.x, size.z) < 8 || size.y < 3 || size.y > 35 || bounds.min.y <= 0.05) continue

    const worldBottom = new THREE.Vector3(bounds.min.x, bounds.min.y, bounds.min.z)
    const worldGround = worldBottom.clone()
    worldGround.y = 0
    const localBottom = object.parent.worldToLocal(worldBottom)
    const localGround = object.parent.worldToLocal(worldGround)
    object.position.add(localGround.sub(localBottom))
    object.updateMatrixWorld(true)
  }
  model.updateMatrixWorld(true)
}

function findStartPosition(model: THREE.Group, colliders: BoxCollider[]) {
  let area: THREE.Box3 | null = null
  model.traverse((object) => {
    if (area || object.name !== 'Plane033' || !(object instanceof THREE.Mesh)) return
    area = new THREE.Box3().setFromObject(object)
  })

  const bounds = area ?? new THREE.Box3(new THREE.Vector3(-12, 0, -12), new THREE.Vector3(12, 0, 12))
  const center = bounds.getCenter(new THREE.Vector3())
  for (let ring = 0; ring < 50; ring++) {
    for (let xStep = -ring; xStep <= ring; xStep++) {
      for (const zStep of [-ring, ring]) {
        const candidate = new THREE.Vector3(center.x + xStep, 0.04, center.z + zStep)
        if (!isBlocked(candidate, colliders, candidate.y)) return candidate
      }
    }
    for (let zStep = -ring + 1; zStep < ring; zStep++) {
      for (const xStep of [-ring, ring]) {
        const candidate = new THREE.Vector3(center.x + xStep, 0.04, center.z + zStep)
        if (!isBlocked(candidate, colliders, candidate.y)) return candidate
      }
    }
  }
  return new THREE.Vector3(center.x, 0.04, center.z)
}

function findSafeStartPosition(preferred: THREE.Vector3, colliders: BoxCollider[], portals: DoorPortal[]) {
  for (let ring = 0; ring <= 24; ring++) {
    for (let xStep = -ring; xStep <= ring; xStep++) {
      for (const zStep of [-ring, ring]) {
        const candidate = new THREE.Vector3(preferred.x + xStep * 1.25, preferred.y, preferred.z + zStep * 1.25)
        if (!isBlocked(candidate, colliders, candidate.y) && !findNearestPortal(candidate, portals, 8)) return candidate
      }
    }
    for (let zStep = -ring + 1; zStep < ring; zStep++) {
      for (const xStep of [-ring, ring]) {
        const candidate = new THREE.Vector3(preferred.x + xStep * 1.25, preferred.y, preferred.z + zStep * 1.25)
        if (!isBlocked(candidate, colliders, candidate.y) && !findNearestPortal(candidate, portals, 8)) return candidate
      }
    }
  }
  return preferred
}

function findInitialYaw(position: THREE.Vector3, portals: DoorPortal[]) {
  let nearest: DoorPortal | null = null
  let nearestDistance = Number.POSITIVE_INFINITY
  for (const portal of portals) {
    const distance = Math.hypot(position.x - portal.position.x, position.z - portal.position.z)
    if (distance < nearestDistance) {
      nearest = portal
      nearestDistance = distance
    }
  }
  return nearest
    ? Math.atan2(nearest.position.x - position.x, nearest.position.z - position.z) + Math.PI
    : 0
}

function buildDoorPortals(
  model: THREE.Group,
  spawn: THREE.Vector3,
  onBuilt: (portals: DoorPortal[]) => void,
) {
  const portals: DoorPortal[] = []
  const objectByName = new Map<string, THREE.Object3D>()
  model.traverse((object) => {
    if (!objectByName.has(object.name)) objectByName.set(object.name, object)
  })

  portalBuildingNames.forEach((objectName, index) => {
    const building = objectByName.get(objectName)
    if (!(building instanceof THREE.Mesh)) return
    const bounds = new THREE.Box3().setFromObject(building)
    const center = bounds.getCenter(new THREE.Vector3())
    const size = bounds.getSize(new THREE.Vector3())
    const towardSpawn = new THREE.Vector3(spawn.x - center.x, 0, spawn.z - center.z)
    if (towardSpawn.lengthSq() === 0) towardSpawn.set(0, 0, 1)
    towardSpawn.normalize()
    const normal = Math.abs(towardSpawn.x) > Math.abs(towardSpawn.z)
      ? new THREE.Vector3(Math.sign(towardSpawn.x), 0, 0)
      : new THREE.Vector3(0, 0, Math.sign(towardSpawn.z))
    const extent = normal.x !== 0 ? size.x / 2 : size.z / 2
    const position = center.clone().addScaledVector(normal, extent + 0.7)
    position.y = 0.04
    const yaw = Math.atan2(-normal.x, -normal.z)
    portals.push({ name: `Appartement ${String(index + 1).padStart(2, '0')}`, position, normal, yaw })
  })
  onBuilt(portals)
}

function findNearestPortal(position: THREE.Vector3, portals: DoorPortal[], maxDistance: number) {
  let nearest: DoorPortal | null = null
  let nearestDistance = maxDistance
  for (const portal of portals) {
    const distance = Math.hypot(position.x - portal.position.x, position.z - portal.position.z)
    if (distance < nearestDistance) {
      nearest = portal
      nearestDistance = distance
    }
  }
  return nearest
}

function createInterior(): Interior {
  const group = new THREE.Group()
  const colliders: BoxCollider[] = []
  const wall = new THREE.MeshStandardMaterial({ color: '#d8d0bd', roughness: 0.92 })
  const floor = new THREE.MeshStandardMaterial({ color: '#746451', roughness: 0.93 })
  const wood = new THREE.MeshStandardMaterial({ color: '#7a5034', roughness: 0.78 })
  const furniture = new THREE.MeshStandardMaterial({ color: '#394b55', roughness: 0.8 })
  const bedMaterial = new THREE.MeshStandardMaterial({ color: '#a8b9bb', roughness: 0.85 })
  const windowMaterial = new THREE.MeshStandardMaterial({
    color: '#6996a8',
    emissive: '#142e3c',
    roughness: 0.25,
    metalness: 0.1,
  })

  const addBox = (
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
    material: THREE.Material,
    solid = false,
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material)
    mesh.position.set(x, y, z)
    group.add(mesh)
    if (solid) {
      mesh.updateMatrixWorld(true)
      colliders.push(new THREE.Box3().setFromObject(mesh))
    }
    return mesh
  }

  addBox(0, -0.08, 0, 4.8, 0.16, 4.8, floor)
  addBox(-2.32, 2.4, 0, 0.16, 4.8, 4.8, wall, true)
  addBox(2.32, 2.4, 0, 0.16, 4.8, 4.8, wall, true)
  addBox(0, 2.4, -2.32, 4.8, 4.8, 0.16, wall, true)
  addBox(-1.64, 2.4, 2.32, 1.52, 4.8, 0.16, wall, true)
  addBox(1.64, 2.4, 2.32, 1.52, 4.8, 0.16, wall, true)
  addBox(0, 4.15, 2.32, 1.76, 1.3, 0.16, wall, true)

  addBox(-0.92, 2.62, 0, 2.8, 0.12, 4.55, floor)
  addBox(2.0, 2.62, 0, 0.55, 0.12, 4.55, floor)
  addBox(1.28, 2.62, -2.0, 1.45, 0.12, 0.7, floor)
  addBox(1.28, 2.62, 2.0, 1.45, 0.12, 0.7, floor)

  addBox(-1.38, 0.43, -1.7, 1.65, 0.86, 0.56, wood, true)
  addBox(-1.35, 0.94, -1.7, 1.72, 0.12, 0.64, furniture)
  addBox(-1.18, 0.43, 0.05, 1.12, 0.86, 0.75, wood, true)
  addBox(-1.18, 0.89, 0.05, 1.28, 0.12, 0.86, furniture)
  addBox(-1.18, 0.48, 0.63, 0.1, 0.96, 0.1, wood)
  addBox(-0.5, 1.05, -2.22, 0.95, 1.05, 0.04, windowMaterial)

  const stairSteps = 13
  for (let step = 0; step < stairSteps; step++) {
    const z = 1.45 - step * 0.24
    const y = 0.12 + step * (buildingFloorHeight / stairSteps)
    addBox(1.08, y, z, 0.9, 0.12, 0.3, wood)
  }
  addBox(0.56, 1.35, 0, 0.08, 2.7, 3.5, wood)
  addBox(1.6, 1.35, 0, 0.08, 2.7, 3.5, wood)

  addBox(-0.82, 2.92, -1.45, 1.55, 0.34, 1.95, bedMaterial, true)
  addBox(-0.82, 3.15, -1.45, 1.62, 0.18, 2.02, furniture)
  addBox(1.88, 3.0, -1.45, 0.55, 0.7, 0.8, wood, true)
  addBox(-1.9, 3.0, 1.4, 0.6, 0.6, 0.55, furniture, true)

  const lamp = new THREE.PointLight(0xffd8a0, 12, 12)
  lamp.position.set(0, 4.2, 0)
  group.add(lamp)
  return { group, colliders }
}

function isBlocked(position: THREE.Vector3, colliders: BoxCollider[], feetY: number) {
  const playerTop = feetY + playerHeight
  for (const box of colliders) {
    if (box.min.y > playerTop || box.max.y < feetY + 0.12) continue
    const closestX = THREE.MathUtils.clamp(position.x, box.min.x, box.max.x)
    const closestZ = THREE.MathUtils.clamp(position.z, box.min.z, box.max.z)
    const dx = position.x - closestX
    const dz = position.z - closestZ
    if (dx * dx + dz * dz < playerRadius * playerRadius) return true
  }
  return false
}

function disposeObjectTree(root: THREE.Object3D) {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return
    object.geometry.dispose()
    const materials = Array.isArray(object.material) ? object.material : [object.material]
    materials.forEach((material) => {
      Object.values(material).forEach((value) => {
        if (value instanceof THREE.Texture) value.dispose()
      })
      material.dispose()
    })
  })
}
