import {
  ball,
  cord,
  cos,
  cutGem,
  group,
  rod,
  sin,
  surface,
  tau,
  type Materials,
  type Parent,
  type Point,
} from './geometry'
import type { Face } from './lookModel'

// These details live in the same model space as the head. Front and profile
// views, the comparison stage, and the software renderer share the geometry.
export function eyeDetails(eye: Parent, m: Materials, face: Face, side: number) {
  const wink = face.wink === (side > 0 ? 'Left eye' : 'Right eye')
  const opening = wink ? 0 : face.lids / 100
  if (opening > 0) {
    const iris = group(eye)
    iris.scale.y = opening
    ball(iris, m.white, [0, 0, 0.001], [0.021, 0.0068, 0.006])
    const shift = face.gaze / 100
    const pupil = group(iris, [shift * 0.008, 0, -0.00048 * shift * shift])
    pupil.scale.y = 1 / Math.max(1, opening)
    ball(pupil, m.eyes, [0, 0, 0.006], [0.008, 0.007, 0.0024])
    ball(pupil, m.black, [0, 0, 0.008], [0.005, 0.005, 0.0015], 10)
    ball(pupil, m.white, [-0.002, 0.003, 0.009], [0.002, 0.002, 0.001], 8)
  }
  const lift = opening * 0.008 - Math.max(0, 1 - opening) * (wink ? -0.003 : 0.003)
  cord(
    eye,
    m.hairDark,
    [
      [-0.021 * side, -0.001, 0.002],
      [-0.006 * side, lift, 0.005],
      [0.009 * side, lift, 0.004],
      [0.025 * side, 0.004 * opening, 0],
    ],
    0.0019,
    8,
  )
  const brow = group(eye, [0, 0.02 + Math.max(0, opening - 1) * 0.013 - (wink ? 0.004 : 0), 0])
  brow.rotation.z = (side * face.brows * Math.PI) / 180
  cord(
    brow,
    m.hairDark,
    [
      [-0.019 * side, -0.001, 0.007],
      [0.009 * side, 0.002, 0.008],
      [0.026 * side, -0.002, 0.005],
    ],
    0.0033,
    8,
  )
}

export function mouthDetails(g: Parent, m: Materials, face: Face) {
  const smile = face.smile * 0.000095
  const opening = face.mouth / 100
  if (opening === 0) {
    cord(
      g,
      m.lips,
      [
        [-0.019, 0.045 + smile, 0.094],
        [-0.006, 0.044 + smile * 0.15, 0.099],
        [0, 0.043, 0.099],
        [0.006, 0.044 + smile * 0.15, 0.099],
        [0.019, 0.045 + smile, 0.094],
      ],
      0.0022,
      10,
    )
    ball(g, m.blush, [0, 0.039, 0.096], [0.012, 0.003, 0.003], 12)
    return
  }
  const width = 0.019 + smile * 0.27 - 0.004 * opening
  const lip = (u: number, t: number, offset = 0): Point => {
    const x = 2 * u - 1
    const edge = x * x
    const gap = Math.sqrt(1 - edge) * opening * 0.019
    return [width * x, 0.043 + edge * (0.002 + smile) + gap * (t - 0.61), 0.099 - 0.004 * edge + offset]
  }
  surface(g, m.black, 20, 2, (u, t) => lip(u, t))
  if (smile > 0.002) surface(g, m.white, 18, 1, (u, t) => lip(0.054 + 0.892 * u, 0.43 + 0.54 * t, 0.0004))
  for (const t of [0, 1]) {
    const points = Array.from({ length: 13 }, (_, i) => lip(i / 12, t, 0.00045))
    cord(g, m.lips, points, t ? 0.0018 : 0.0021, 18)
  }
}

export function earDetails(g: Parent, m: Materials, face: Face, s: number) {
  if (face.ears === 'Pointed') {
    rod(g, m.skin, [s * 0.093, 0.09, 0], [s * 0.159, 0.141, -0.056], 0.022, 0.001, 14)
    rod(g, m.blush, [s * 0.099, 0.093, 0.01], [s * 0.142, 0.125, -0.027], 0.012, 0.001, 12)
  }
  if (face.earrings === 'None') return
  cutGem(g, m.trim, [s * 0.098, 0.068, 0.011], [0.007, 0.008, 0.006])
  if (face.earrings === 'Drops') {
    cutGem(g, m.gem, [s * 0.098, 0.048, 0.011], [0.006, 0.015, 0.006])
  } else if (face.earrings === 'Rings') {
    const points = Array.from({ length: 17 }, (_, i): Point => [
      s * (0.101 + 0.012 * cos((i * tau) / 16)),
      0.052 + 0.017 * sin((i * tau) / 16),
      0.012 + 0.006 * cos((i * tau) / 16),
    ])
    cord(g, m.trim, points, 0.0025, 20)
    cutGem(g, m.gem, [s * 0.101, 0.032, 0.012], [0.004, 0.006, 0.003])
  } else ball(g, m.gem, [s * 0.099, 0.068, 0.015], [0.005, 0.005, 0.004], 10)
}

function facePoint(s: number, x: number, y: number, offset = 0): Point {
  // At cheek height the head approximates an elliptical cross section.
  const z = 0.003 + 0.096 * Math.sqrt(Math.max(0, 1 - (x / 0.092) ** 2))
  return [s * x, y, z + offset]
}
export function faceDetails(g: Parent, m: Materials, face: Face, s: number) {
  if (face.mark === 'Freckles') {
    for (let i = 0; i < 17; i++) {
      const x = 0.023 + ((i * 7) % 17) * 0.00285
      const y = 0.079 + 0.006 * sin(i * 1.34) + 0.003 * cos(i * 2.7)
      const r = 0.0013 + 0.00045 * cos(i * 0.83)
      ball(g, m.blush, facePoint(s, x, y, 0.0008), [r, r, r + 0.0008], 7)
    }
  } else if (face.mark === 'Twin stripes') {
    for (let i = 0; i < 2; i++) {
      const line = Array.from({ length: 6 }, (_, j) =>
        facePoint(s, 0.042 + j * 0.005, 0.072 - i * 0.008 + j * 0.003, 0.0015),
      )
      cord(g, m.cloth, line, 0.002, 8)
    }
  } else if (face.mark === 'Moonstones') {
    for (let i = 0; i < 3; i++) {
      const x = 0.048 + i * 0.011
      const y = 0.077 + i * 0.004
      cutGem(g, i === 1 ? m.trim : m.gem, facePoint(s, x, y, 0.002), [0.0034, 0.0055, 0.003])
    }
  }
  const mono = face.glasses === 'Monocle'
  if (face.glasses === 'None' || (mono && s < 0)) return
  const x = (0.037 * face.spacing) / 100
  const size = face.eyeSize / 100
  const a = 0.024 * size,
    b = 0.019 * size
  const frame = group(g, [s * x, 0.106, 0.111])
  frame.rotation.y = s * 0.18
  // Half-rims use an arched brow with a fine lower bar.
  const circle = (angle: number): Point => [a * cos(angle), b * sin(angle), 0]
  const points = Array.from({ length: 25 }, (_, i) => circle((i * tau) / 24))
  if (face.glasses === 'Half-rim') {
    cord(frame, m.trim, points.slice(0, 13), 0.0025, 20)
    cord(frame, m.trimDark, points.slice(12), 0.0008, 20)
  } else cord(frame, m.trim, points, 0.0019, 28)
  if (mono) {
    cord(
      frame,
      m.trim,
      [
        [a, 0, 0],
        [a + 0.009, -0.025, -0.013],
        [a + 0.013, -0.064, -0.026],
        [a + 0.022, -0.079, -0.048],
        [0.06, -0.039, -0.093],
      ],
      0.001,
      18,
    )
  } else {
    cord(
      g,
      m.trim,
      [
        [s * (x + a * 0.97), 0.106, 0.107],
        [s * 0.087, 0.104, 0.082],
        [s * 0.099, 0.103, 0.015],
        [s * 0.098, 0.094, -0.01],
      ],
      0.0018,
    )
    if (s === 1) {
      const offset = x - a * 0.97
      cord(
        g,
        m.trim,
        [
          [-offset, 0.106, 0.115],
          [0, 0.111, 0.117],
          [offset, 0.106, 0.115],
        ],
        0.0018,
      )
    }
  }
}

export function tiedHair(g: Parent, m: Materials, twins: boolean) {
  if (twins) {
    for (const s of [-1, 1]) {
      const knot = group(g, [s * 0.092, 0.211, -0.035])
      ball(knot, m.hair, [0, 0, 0], [0.055, 0.058, 0.056], 18)
      knot.rotation.z = s * 0.46
      for (let j = 0; j < 4; j++) {
        const a = j * 0.42
        const arc = Array.from({ length: 17 }, (_, i): Point => {
          const t = (i * tau) / 16
          return [0.054 * cos(t) * cos(a) + 0.008 * sin(a), 0.058 * sin(t), 0.056 * cos(t) * sin(a) - 0.008 * cos(a)]
        })
        cord(knot, j === 1 ? m.hairLight : m.hair, arc, 0.005, 20)
      }
      rod(knot, m.trim, [-s * 0.043, -0.042, 0], [s * 0.064, 0.048, 0.004], 0.003)
      cutGem(knot, m.gem, [s * 0.064, 0.048, 0.004], [0.009, 0.013, 0.01])
    }
    return
  }
  const tie = group(g, [0, 0.191, -0.1])
  ball(tie, m.trim, [0, 0, -0.013], [0.036, 0.037, 0.026])
  for (let i = 0; i < 9; i++) {
    const a = (tau * i) / 9
    const points: Point[] = [
      [0.02 * sin(a), 0.005, -0.015 + 0.01 * cos(a)],
      [0.036 * sin(a), 0.017, -0.079 + 0.029 * cos(a)],
      [0.019 + 0.041 * sin(a), -0.068, -0.134 + 0.037 * cos(a)],
      [0.035 + 0.03 * sin(a), -0.195, -0.139 + 0.027 * cos(a)],
      [0.073 + 0.02 * sin(a), -0.303, -0.171 + 0.018 * cos(a)],
    ]
    cord(tie, i % 4 === 0 ? m.hairLight : m.hair, points, i % 4 === 0 ? 0.009 : 0.019, 20)
    rod(tie, m.hair, points[4], [0.108 + 0.022 * sin(a), -0.354, -0.207 + 0.016 * cos(a)], 0.014, 0.001)
  }
}
