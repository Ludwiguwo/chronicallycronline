import * as THREE from 'three'
import { frameCamera, scenery, type CameraSettings, type Look } from './lookModel'
import { cos, sin, type Surface } from './geometry'

export function getCamera(look: Look, view: CameraSettings, aspect: number, comparison?: Look) {
  const { height, width, center } = frameCamera(look, view, aspect, comparison)
  const camera = new THREE.OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, 0.01, 20)
  const azimuth = THREE.MathUtils.degToRad(view.angle)
  const tilt = THREE.MathUtils.degToRad(view.tilt)
  camera.position.set(4 * sin(azimuth) * cos(tilt), center + 4 * sin(tilt), 4 * cos(azimuth) * cos(tilt))
  camera.lookAt(0, center, 0)
  camera.updateMatrixWorld()
  return camera
}

export function lights(camera: THREE.Camera, look: Look) {
  function directional(color: string, power: number, x: number, y: number, z: number) {
    const light = new THREE.DirectionalLight(color, power)
    light.position.set(x, y, z)
    camera.add(light, light.target)
  }
  camera.add(new THREE.HemisphereLight('#f0f3ff', '#bc9683', 1.45))
  directional('#fff3e8', 2.52, -2.8, 3.8, 3.3)
  directional('#bbcdee', 1.08, 3.2, 1.3, 1.7)
  directional(scenery[look.scene][2], 4.1, 2.1, 2, -3.3)
  directional('#ffdeb0', 1.3, -1.7, 0.3, -1.2)
}

const outputColor = Uint8ClampedArray.from({ length: 4097 }, (_, i) => {
  const v = i / 4096
  return 255 * (v < 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)
})
const display = (n: number) => outputColor[Math.min(4096, Math.max(0, Math.round(n * 4096)))]

// CPU fallback for browsers without WebGL2 and for offline album art.
// The orthographic projection means barycentric depth and color interpolation
// need no perspective correction. Draw into a depth buffer, then darken seams.
export function rasterize(model: THREE.Group, camera: THREE.OrthographicCamera, width: number, height: number) {
  const out = new Uint8ClampedArray(width * height * 4)
  const depth = new Float32Array(width * height).fill(-Infinity)
  const matrix = new THREE.Matrix4(),
    normal = new THREE.Matrix3(),
    p = new THREE.Vector3()
  const sx = width / (camera.right - camera.left),
    sy = height / (camera.top - camera.bottom)
  const halfX = width / 2,
    halfY = height / 2
  model.updateMatrixWorld(true)
  model.traverseVisible((obj) => {
    if (!(obj instanceof THREE.Mesh)) return
    const geo = obj.geometry as THREE.BufferGeometry
    const mat = obj.material as Surface
    const position = geo.getAttribute('position'),
      normals = geo.getAttribute('normal')
    const index = geo.getIndex()
    const points = new Float32Array(position.count * 6)
    matrix.multiplyMatrices(camera.matrixWorldInverse, obj.matrixWorld)
    normal.getNormalMatrix(matrix)
    const metal = mat.metalness
    for (let i = 0; i < position.count; i++) {
      const offset = 6 * i
      p.fromBufferAttribute(position, i).applyMatrix4(matrix)
      points[offset] = halfX + p.x * sx
      points[offset + 1] = halfY - p.y * sy
      points[offset + 2] = p.z
      p.fromBufferAttribute(normals, i).applyMatrix3(normal).normalize()
      if (p.z < 0) p.negate()
      const key = Math.max(0, -0.478 * p.x + 0.655 * p.y + 0.584 * p.z)
      const bounce = Math.max(0, 0.84 * p.x + 0.334 * p.y + 0.429 * p.z)
      const sheen = (1 - p.z) ** 3
      const rim = Math.max(0, 0.66 * p.x + 0.68 * p.y - 0.322 * p.z) ** 4
      const spec = Math.max(0, -0.277 * p.x + 0.351 * p.y + 0.893 * p.z) ** (8 + 24 * (1 - mat.roughness))
      const shine = spec * (0.036 + metal * 0.68) + rim * (0.12 + metal * 0.68) + sheen * (0.031 + metal * 0.045)
      const light = 0.321 + 0.132 * p.y + key * 0.743 + bounce * 0.224
      const { color, emissive } = mat
      points[offset + 3] = display(color.r * (light + 0.062 * key) + shine + emissive.r)
      points[offset + 4] = display(color.g * light + shine + emissive.g)
      points[offset + 5] = display(color.b * (light + 0.081 * bounce) + shine * 1.04 + emissive.b)
    }
    const n = index?.count ?? position.count
    for (let i = 0; i < n; i += 3) {
      const a = 6 * (index ? index.getX(i) : i)
      const b = 6 * (index ? index.getX(i + 1) : i + 1)
      const c = 6 * (index ? index.getX(i + 2) : i + 2)
      const ax = points[a],
        ay = points[a + 1],
        bx = points[b],
        by = points[b + 1],
        cx = points[c],
        cy = points[c + 1]
      const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))),
        x1 = Math.min(width - 1, Math.floor(Math.max(ax, bx, cx)))
      const y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy))),
        y1 = Math.min(height - 1, Math.floor(Math.max(ay, by, cy)))
      if (x0 > x1 || y0 > y1) continue
      const det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
      if (Math.abs(det) < 0.00001) continue
      const du = (by - cy) / det,
        dv = (cy - ay) / det
      for (let y = y0; y <= y1; y++) {
        let u = du * (x0 - cx) + ((cx - bx) * (y - cy)) / det
        let v = dv * (x0 - cx) + ((ax - cx) * (y - cy)) / det
        for (let x = x0; x <= x1; x++, u += du, v += dv) {
          const w = 1 - u - v
          if (u < -0.00001 || v < -0.00001 || w < -0.00001) continue
          const at = y * width + x
          const z = u * points[a + 2] + v * points[b + 2] + w * points[c + 2]
          if (z <= depth[at]) continue
          depth[at] = z
          for (let k = 0; k < 3; k++)
            out[at * 4 + k] = u * points[a + 3 + k] + v * points[b + 3 + k] + w * points[c + 3 + k]
          out[at * 4 + 3] = 255
        }
      }
    }
  })
  const r = Math.max(1, Math.round(sx * 0.012))
  const offsets = [
    r,
    -r,
    r * width,
    -r * width,
    2 * r * (width + 1),
    2 * r * (width - 1),
    -2 * r * (width + 1),
    -2 * r * (width - 1),
  ]
  for (let i = 0; i < depth.length; i++) {
    if (depth[i] === -Infinity) continue
    let amount = 1
    for (const offset of offsets) {
      const d = depth[i + offset] - depth[i]
      if (d > 0.009 && d < 0.195) amount -= 0.052
    }
    for (let j = 0; j < 3; j++) out[i * 4 + j] *= amount
  }
  return out
}
