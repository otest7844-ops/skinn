import { useEffect, useRef, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import './DirtyStreetViewer.css'

type ViewerAsset = {
  title: string
  modelName: string
  source: string
  textureRoot: string
  textureFiles: Record<string, string>
  mapTextureBasenames?: boolean
  format: 'fbx' | 'glb'
  archiveName: string
}

const dirtyStreetAsset: ViewerAsset = {
  title: 'Dirty Street',
  modelName: 'SM_Poubelle2',
  source: '/models/dirty-street/source/SM_Poubelle2.fbx',
  textureRoot: '/models/dirty-street/textures/',
  textureFiles: {
    'test_lambert3_basecolor.png': 'TEST_lambert3_BaseColor.png',
    'test_lambert3_normal.png': 'TEST_lambert3_Normal.png',
    'test_lambert4_basecolor.png': 'TEST_lambert3_BaseColor.png',
    't_poubelle_e.png': 'T_Poubelle_E.png',
    't_wallpoubelle_b.png': 'T_WallPoubelle_B.png',
    't_wallpoubelle_n.png': 'T_WallPoubelle_N.png',
    'internal_ground_ao_texture.jpeg': 'internal_ground_ao_texture.jpeg',
  },
  format: 'fbx',
  archiveName: 'dirty-street.zip',
}

const rishimoonAsset: ViewerAsset = {
  title: 'Carte RP Rishimoon',
  modelName: '23-map-rp-rishimoon',
  source: '/models/rp-rishimoon/source/rp-rishimoon.glb',
  textureRoot: '/models/rp-rishimoon/textures/',
  textureFiles: {
    'material_27_diffuse_4.png': 'Material_27_diffuse_4.png',
    'material_1_diffuse_2.png': 'Material_1_diffuse_2.png',
    'material_20_diffuse_5.png': 'Material_20_diffuse_5.png',
    'floodlight_uv_basecolor_6.png': 'floodlight_uv_baseColor_6.png',
    'material_41_diffuse_7.png': 'Material_41_diffuse_7.png',
    'qe_blastdoor_basecolor_8.png': 'qe_blastdoor_baseColor_8.png',
    '1000028353_1.jpeg': '1000028353_1.jpeg',
    'material_11_diffuse_0.png': 'Material_11_diffuse_0.png',
    'material_51_diffuse_9.png': 'Material_51_diffuse_9.png',
    'material_16_diffuse_3.png': 'Material_16_diffuse_3.png',
  },
  format: 'glb',
  archiveName: '23-map-rp-rishimoon.zip',
}

const shooterCityAsset: ViewerAsset = {
  title: 'Shooter City',
  modelName: 'Carte de ville · map.fbx',
  source: '/models/shooter-city/source/map.fbx',
  textureRoot: '/models/shooter-city/textures/',
  textureFiles: {
    'texture_pbr_20250901 (1).png': 'texture_pbr_20250901.png',
  },
  mapTextureBasenames: true,
  format: 'fbx',
  archiveName: 'a-map-for-a-shooter-a-city-with-streets.zip',
}

const modelPages = [
  { href: '/dirty-street.html', label: 'Dirty Street' },
  { href: '/rp-rishimoon.html', label: 'Rishimoon' },
  { href: '/shooter-city.html', label: 'Shooter City' },
]

const currentPath = window.location.pathname
const activeAsset = currentPath.endsWith('/rp-rishimoon.html')
  ? rishimoonAsset
  : currentPath.endsWith('/shooter-city.html')
    ? shooterCityAsset
    : dirtyStreetAsset

type ViewerStatus = 'loading' | 'ready' | 'error'

export default function DirtyStreetViewer() {
  const viewportRef = useRef<HTMLDivElement>(null)
  const controlsRef = useRef<OrbitControls | null>(null)
  const initialViewRef = useRef<{ position: THREE.Vector3; target: THREE.Vector3 } | null>(null)
  const [loadProgress, setLoadProgress] = useState<number | null>(null)
  const [status, setStatus] = useState<ViewerStatus>('loading')

  useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return

    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#111318')
    scene.fog = activeAsset.format === 'fbx' ? new THREE.Fog('#111318', 12, 30) : null

    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100)
    const initialCameraPosition = activeAsset.format === 'glb'
      ? new THREE.Vector3(4, 2.8, 4.8)
      : new THREE.Vector3(5, 4, 6)
    camera.position.copy(initialCameraPosition)

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.15
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap
    viewport.appendChild(renderer.domElement)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.07
    controls.minDistance = 2
    controls.maxDistance = 14
    controls.maxPolarAngle = Math.PI * 0.49
    controlsRef.current = controls

    const hemisphereLight = new THREE.HemisphereLight(0xdde5f0, 0x36332f, 2.1)
    scene.add(hemisphereLight)

    const keyLight = new THREE.DirectionalLight(0xffe4bd, 3.5)
    keyLight.position.set(-4, 8, 5)
    keyLight.castShadow = true
    keyLight.shadow.mapSize.set(1024, 1024)
    scene.add(keyLight)

    const fillLight = new THREE.DirectionalLight(0x9ab9e8, 1.4)
    fillLight.position.set(4, 3, -5)
    scene.add(fillLight)

    const ground = activeAsset.format === 'fbx'
      ? new THREE.Mesh(
        new THREE.PlaneGeometry(100, 100),
        new THREE.MeshStandardMaterial({ color: '#24272b', roughness: 0.92 }),
      )
      : null
    if (ground) {
      ground.rotation.x = -Math.PI / 2
      ground.position.y = -0.02
      ground.receiveShadow = true
      scene.add(ground)
    }

    const grid = activeAsset.format === 'fbx'
      ? new THREE.GridHelper(24, 48, 0x6c6256, 0x393a3a)
      : null
    if (grid) {
      grid.position.y = 0
      scene.add(grid)
    }

    let model: THREE.Group | null = null
    let animationFrame = 0
    let disposed = false

    const manager = new THREE.LoadingManager()
    manager.setURLModifier((url) => {
      const originalFilename = decodeURIComponent(url.split(/[\\/]/).pop() ?? '')
      const filename = originalFilename.toLowerCase()
      let textureFile = activeAsset.textureFiles[filename]
      if (!textureFile && activeAsset.mapTextureBasenames && /\.(?:png|jpe?g)$/i.test(filename)) {
        if (filename.endsWith('.jpg')) {
          textureFile = `${originalFilename.slice(0, -4)}.jpeg`
        } else if (/^\d+_/.test(filename)) {
          textureFile = `Без названия${originalFilename}`
        } else {
          textureFile = originalFilename
        }
      }
      return textureFile ? `${activeAsset.textureRoot}${encodeURIComponent(textureFile)}` : url
    })

    const handleModelLoaded = (loadedModel: THREE.Group) => {
      if (disposed) {
        disposeModel(loadedModel)
        return
      }

      model = loadedModel
      model.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.castShadow = true
          object.receiveShadow = true
          const materials = Array.isArray(object.material) ? object.material : [object.material]
          materials.forEach((material) => {
            if ('map' in material && material.map) material.map.colorSpace = THREE.SRGBColorSpace
            if ('emissiveMap' in material && material.emissiveMap) {
              material.emissiveMap.colorSpace = THREE.SRGBColorSpace
            }
          })
        }
      })

      const bounds = new THREE.Box3().setFromObject(model)
      const size = bounds.getSize(new THREE.Vector3())
      const center = bounds.getCenter(new THREE.Vector3())
      const largestDimension = Math.max(size.x, size.y, size.z)

      if (largestDimension === 0 || !Number.isFinite(largestDimension)) {
        setStatus('error')
        return
      }

      const fitScale = (activeAsset.format === 'glb' ? 5.4 : 3.8) / largestDimension
      model.scale.setScalar(fitScale)
      model.position.copy(model.position.clone().sub(center).multiplyScalar(fitScale))
      const fittedBounds = new THREE.Box3().setFromObject(model)
      model.position.y -= fittedBounds.min.y
      scene.add(model)
      const target = new THREE.Vector3(0, Math.max(size.y * model.scale.y * 0.45, 0.3), 0)
      const sphere = fittedBounds.getBoundingSphere(new THREE.Sphere())
      const halfVerticalFov = THREE.MathUtils.degToRad(camera.fov / 2)
      const fitDistance = sphere.radius / Math.sin(halfVerticalFov) * 1.1
      const cameraDirection = initialCameraPosition.clone().normalize()
      camera.position.copy(target).add(cameraDirection.multiplyScalar(fitDistance))
      controls.target.copy(target)
      controls.update()
      initialViewRef.current = { position: camera.position.clone(), target: target.clone() }
      setLoadProgress(null)
      setStatus('ready')
    }

    const handleLoadError = (error: unknown) => {
      console.error(`Impossible de charger le modèle 3D ${activeAsset.title}.`, error)
      setLoadProgress(null)
      if (!disposed) setStatus('error')
    }

    const handleProgress = (event: ProgressEvent) => {
      if (event.lengthComputable && event.total > 0) {
        setLoadProgress((event.loaded / event.total) * 100)
      }
    }

    if (activeAsset.format === 'glb') {
      new GLTFLoader(manager).load(activeAsset.source, (gltf) => {
        handleModelLoaded(gltf.scene)
      }, handleProgress, handleLoadError)
    } else {
      new FBXLoader(manager).load(activeAsset.source, handleModelLoaded, handleProgress, handleLoadError)
    }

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

    const render = () => {
      animationFrame = window.requestAnimationFrame(render)
      controls.update()
      renderer.render(scene, camera)
    }
    render()

    return () => {
      disposed = true
      window.cancelAnimationFrame(animationFrame)
      resizeObserver.disconnect()
      controlsRef.current = null
      controls.dispose()
      if (model) disposeModel(model)
      if (ground) {
        ground.geometry.dispose()
        ground.material.dispose()
      }
      if (grid) {
        grid.geometry.dispose()
        if (Array.isArray(grid.material)) grid.material.forEach((material) => material.dispose())
        else grid.material.dispose()
      }
      renderer.dispose()
      if (viewport.contains(renderer.domElement)) viewport.removeChild(renderer.domElement)
    }
  }, [])

  function resetView() {
    const controls = controlsRef.current
    const initialView = initialViewRef.current
    if (!controls || !initialView) return
    controls.target.copy(initialView.target)
    controls.object.position.copy(initialView.position)
    controls.update()
  }

  return (
    <main className="dirty-street-viewer">
      <div ref={viewportRef} className="dirty-street-viewport" aria-label="Vue 3D interactive du modèle" />
      <header className="dirty-street-header">
        <a className="dirty-street-back" href="/">← Chicago</a>
        <div className="dirty-street-title">
          <span>MODÈLE 3D · {activeAsset.format.toUpperCase()}</span>
          <h1>{activeAsset.title}</h1>
          <p>{activeAsset.modelName}</p>
        </div>
        <button
          className="dirty-street-reset"
          type="button"
          onClick={resetView}
          aria-label="Réinitialiser la vue"
          title="Réinitialiser la vue"
        >
          <RotateCcw size={18} aria-hidden="true" />
        </button>
      </header>
      <div className={`dirty-street-status dirty-street-status--${status}`} role="status" aria-live="polite">
        {status === 'loading' && (
          <>Chargement du modèle…{loadProgress !== null ? ` ${Math.round(loadProgress)} %` : ''}</>
        )}
        {status === 'ready' && 'Glissez pour tourner · Molette pour zoomer'}
        {status === 'error' && 'Le modèle 3D n’a pas pu être chargé.'}
      </div>
      <nav className="dirty-street-switch" aria-label="Autres modèles 3D">
        {activeAsset === shooterCityAsset && (
          <a className="dirty-street-play-link" href="/shooter-city-game.html">Jouer la ville</a>
        )}
        {modelPages.filter((page) => page.href !== currentPath).map((page) => (
          <a href={page.href} key={page.href}>{page.label}</a>
        ))}
      </nav>
      <span className="dirty-street-credit">Modèle et textures importés depuis {activeAsset.archiveName}</span>
    </main>
  )
}

function disposeModel(model: THREE.Object3D) {
  model.traverse((object) => {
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
