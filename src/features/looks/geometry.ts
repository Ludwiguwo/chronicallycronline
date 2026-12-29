import * as THREE from 'three'
import type { Look } from './lookModel'

export type Point = [number, number, number]
export type Band = [y: number, halfWidth: number, halfDepth: number, centerZ?: number]
export type Parent = THREE.Object3D
export type Surface = THREE.MeshStandardMaterial
export const tau = Math.PI * 2
export const sin = Math.sin
export const cos = Math.cos
export const v = (p: Point) => new THREE.Vector3(...p)
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const at = (a: Point, b: Point, t: number): Point => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
export function group(parent: Parent, position: Point = [0, 0, 0]) {
  const g = new THREE.Group()
  g.position.set(...position)
  parent.add(g)
  return g
}
export function attach(parent: Parent, geometry: THREE.BufferGeometry, material: Surface, position: Point = [0, 0, 0]) {
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.set(...position)
  parent.add(mesh)
  return mesh
}
export function ball(parent: Parent, mat: Surface, pos: Point, scale: Point, detail = 14) {
  const mesh = attach(parent, new THREE.SphereGeometry(1, detail, Math.max(6, Math.floor(detail * 0.66))), mat, pos)
  mesh.scale.set(...scale)
  return mesh
}
export function cutGem(parent: Parent, mat: Surface, pos: Point, scale: Point) {
  const mesh = attach(parent, new THREE.OctahedronGeometry(1), mat, pos)
  mesh.scale.set(...scale)
  return mesh
}
export function between(parent: Parent, from: Point, to: Point) {
  const end = v(to).sub(v(from))
  const g = group(parent, from)
  const length = end.length()
  if (length > 0) g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.normalize())
  return { g, length }
}
export function rod(parent: Parent, mat: Surface, start: Point, end: Point, rStart: number, rEnd = rStart, sides = 10) {
  const { g, length } = between(parent, start, end)
  return attach(g, new THREE.CylinderGeometry(rEnd, rStart, length, sides), mat, [0, length / 2, 0])
}
export function cord(parent: Parent, mat: Surface, points: Point[], radius: number, segments = 12) {
  const curve = new THREE.CatmullRomCurve3(points.map(v))
  return attach(parent, new THREE.TubeGeometry(curve, segments, radius, 6), mat)
}

// Parametric fabric and sheet metal. The U axis follows a hem or a ring.
// Close the seam by indexing the first vertex again, preserving smooth normals.
export function surface(
  parent: Parent,
  mat: Surface,
  cols: number,
  rows: number,
  point: (u: number, t: number, i: number, j: number) => Point,
  closed = false,
) {
  const positions: number[] = []
  const indices: number[] = []
  const stride = closed ? cols : cols + 1
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i < stride; i++) {
      positions.push(...point(i / cols, j / rows, i, j))
      if (j === rows || i === cols) continue
      const a = j * stride + i,
        b = j * stride + ((i + 1) % stride)
      indices.push(a, b, a + stride, b, b + stride, a + stride)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return attach(parent, geo, mat)
}
export function loft(
  parent: Parent,
  mat: Surface,
  bands: Band[],
  steps = 24,
  warp?: (angle: number, level: number, p: Point) => Point,
) {
  return surface(
    parent,
    mat,
    steps,
    bands.length - 1,
    (u, _t, _i, j) => {
      const [y, w, d, z = 0] = bands[j]
      const p: Point = [w * sin(u * tau), y, z + d * cos(u * tau)]
      return warp ? warp(u * tau, j, p) : p
    },
    true,
  )
}
export function rim(parent: Parent, mat: Surface, y: number, w: number, d: number, h = 0.012, z = 0) {
  return loft(parent, mat, [
    [y - h * 0.5, w * 0.99, d * 0.99, z],
    [y - h * 0.32, w, d, z],
    [y + h * 0.32, w, d, z],
    [y + h * 0.5, w * 0.99, d * 0.99, z],
  ])
}
export function jewel(parent: Parent, m: Materials, p: Point, scale = 1) {
  const holder = group(parent, p)
  holder.scale.setScalar(scale)
  cutGem(holder, m.trim, [0, 0, 0], [0.037, 0.053, 0.015])
  cutGem(holder, m.gem, [0, 0, 0.009], [0.025, 0.038, 0.016])
  return holder
}

export function materials(look: Look) {
  const { main, accent, metal, leather, gem, hair, skin, eyes } = look.dyes
  const material = (color: string, roughness = 0.7, metalness = 0.04, brightness = 1) => {
    const mat = new THREE.MeshStandardMaterial({ color, roughness, metalness, side: THREE.DoubleSide })
    mat.color.multiplyScalar(brightness)
    return mat
  }
  const stone = material(gem, 0.18, 0.18)
  stone.emissive.copy(stone.color).multiplyScalar(0.2)
  return {
    armor: material(main, 0.37, 0.45),
    armorLight: material(main, 0.28, 0.48, 1.35),
    armorDark: material(main, 0.45, 0.37, 0.48),
    cloth: material(accent, 0.84),
    clothDark: material(accent, 0.82, 0.02, 0.54),
    trim: material(metal, 0.24, 0.64),
    trimDark: material(metal, 0.36, 0.52, 0.52),
    hide: material(leather, 0.66),
    hideDark: material(leather, 0.8, 0.05, 0.52),
    under: material('#242633', 0.74),
    gem: stone,
    steel: material('#bdcedd', 0.25, 0.52),
    edge: material('#f9fafb', 0.18, 0.52),
    hair: material(hair, 0.66),
    hairLight: material(hair, 0.53, 0.04, 1.5),
    hairDark: material(hair, 0.74, 0.03, 0.55),
    skin: material(skin, 0.81, 0.01),
    lips: material(look.face?.lips ?? '#884e4f'),
    blush: material(skin, 0.77, 0.02, 0.74),
    white: material('#f7f1e8'),
    black: material('#17151d'),
    eyes: material(eyes, 0.3),
    bone: material('#efe1c0', 0.7),
  }
}
export type Materials = ReturnType<typeof materials>

export function disposeModel(root: THREE.Object3D) {
  const used = new Set<THREE.Material>()
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose()
      if (Array.isArray(obj.material)) obj.material.forEach((m) => used.add(m))
      else used.add(obj.material)
    }
  })
  used.forEach((material) => material.dispose())
}
