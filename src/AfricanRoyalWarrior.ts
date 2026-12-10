import * as THREE from 'three'
import type { Group, Material } from 'three'

export function createAfricanRoyalWarrior(): Group {
  const root = new THREE.Group()

  const mat = (color: string, metalness = 0, roughness = 0.65) =>
    new THREE.MeshStandardMaterial({ color, metalness, roughness })

  const skin = mat('#542b1d')
  const gold = mat('#e6a51b', 0.8, 0.25)
  const darkGold = mat('#9b5b13', 0.7)
  const red = mat('#a81720')
  const black = mat('#211c1b')

  function sphere(x: number, y: number, z: number, sx: number, sy: number, sz: number, material: Material) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), material)
    mesh.position.set(x, y, z)
    mesh.scale.set(sx, sy, sz)
    mesh.castShadow = true
    root.add(mesh)
    return mesh
  }

  function cylinder(
    x: number,
    y: number,
    z: number,
    rt: number,
    rb: number,
    height: number,
    material: Material,
  ) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, height, 16), material)
    mesh.position.set(x, y, z)
    mesh.castShadow = true
    root.add(mesh)
    return mesh
  }

  function link(a: [number, number, number], b: [number, number, number], radius: number, material: Material) {
    const start = new THREE.Vector3(...a)
    const end = new THREE.Vector3(...b)
    const direction = new THREE.Vector3().subVectors(end, start)
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.8, radius, direction.length(), 12),
      material,
    )
    mesh.position.copy(start).add(end).multiplyScalar(0.5)
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize())
    mesh.castShadow = true
    root.add(mesh)
    return mesh
  }

  for (const x of [-0.25, 0.25]) {
    link([x, 0.25, 0], [x, 0.95, 0], 0.13, skin)
    sphere(x, 0.12, 0.12, 0.18, 0.12, 0.3, black)
    cylinder(x, 0.25, 0, 0.17, 0.14, 0.12, gold)
    cylinder(x, 0.55, 0, 0.15, 0.14, 0.09, red)
  }

  cylinder(0, 1.65, 0, 0.34, 0.43, 0.95, skin)

  const tunic = cylinder(0, 1.43, 0, 0.45, 0.37, 0.62, red)
  tunic.scale.z = 0.75

  cylinder(0, 1.12, 0, 0.4, 0.4, 0.14, gold)
  sphere(0, 1.12, 0.38, 0.19, 0.19, 0.07, darkGold)
  sphere(0, 1.12, 0.44, 0.11, 0.11, 0.035, gold)

  const capeGeometry = new THREE.BufferGeometry()
  capeGeometry.setAttribute('position', new THREE.Float32BufferAttribute([
    -0.35, 2.05, -0.13,
    0.35, 2.05, -0.13,
    -0.7, 0.25, -0.28,
    0.7, 0.25, -0.28,
  ], 3))
  capeGeometry.setIndex([0, 2, 1, 1, 2, 3])
  capeGeometry.computeVertexNormals()
  root.add(new THREE.Mesh(
    capeGeometry,
    new THREE.MeshStandardMaterial({ color: '#99151d', side: THREE.DoubleSide, roughness: 0.85 }),
  ))

  sphere(0, 2.45, 0, 0.23, 0.3, 0.22, skin)
  sphere(0, 2.68, -0.015, 0.23, 0.1, 0.22, black)

  for (const x of [-0.09, 0.09]) {
    sphere(x, 2.48, 0.205, 0.045, 0.025, 0.018, black)
  }

  sphere(0, 2.29, 0.12, 0.13, 0.11, 0.1, black)
  cylinder(0, 2.69, 0, 0.25, 0.25, 0.09, gold)
  sphere(0, 2.76, 0.02, 0.07, 0.06, 0.07, red)

  for (let i = 0; i < 9; i++) {
    const angle = (i / 8) * Math.PI
    sphere(Math.cos(angle) * 0.3, 2.05 - Math.sin(angle) * 0.15, 0.12, 0.045, 0.045, 0.045, gold)
  }

  for (const side of [-1, 1]) {
    sphere(side * 0.43, 2.02, 0, 0.2, 0.2, 0.2, gold)
    link([side * 0.43, 1.98, 0], [side * 0.57, 1.55, 0.04], 0.105, skin)
    cylinder(side * 0.57, 1.62, 0.04, 0.14, 0.14, 0.12, gold)
    sphere(side * 0.57, 1.52, 0.04, 0.11, 0.11, 0.11, skin)
    cylinder(side * 0.57, 1.48, 0.04, 0.13, 0.13, 0.1, gold)
  }

  for (let y = 0.85; y < 1.05; y += 0.1) {
    sphere(0, y, 0.34, 0.045, 0.045, 0.025, gold)
  }

  const spearX = -0.85
  cylinder(spearX, 1.65, 0.05, 0.025, 0.025, 2.45, black)
  cylinder(spearX, 2.92, 0.05, 0.07, 0, 0.3, gold)

  const spearTip = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.38, 4), gold)
  spearTip.position.set(spearX, 3.27, 0.05)
  root.add(spearTip)

  root.position.y = 0
  root.scale.setScalar(1)
  root.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.castShadow = true
      object.receiveShadow = true
    }
  })

  return root
}
