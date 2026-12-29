import {
  ball,
  cord,
  cos,
  cutGem,
  group,
  jewel,
  loft,
  mix,
  rim,
  rod,
  sin,
  surface,
  tau,
  type Materials,
  type Parent,
  type Point,
} from './geometry'
import type { Look } from './lookModel'

export function cloak(parent: Parent, look: Look, m: Materials) {
  const style = look.gear.cape
  if (style === 'None') return
  const length = style === 'Travel' ? 0.79 : 1.425
  const shape = (side: number, u: number, t: number): Point => {
    const a = side * u
    const width = 0.22 + 0.2 * t
    const crease = sin(9 * Math.PI * a + sin(t * 3) * 0.65) * (0.012 + 0.013 * t)
    const gap = style === 'Divided' ? 0.108 * t * t : 0
    return [
      (a * width + gap * side * (1 - u)) * (1 + 0.045 * cos(3 * t)),
      1.562 - length * t + 0.076 * t * a * a + 0.011 * sin(4 * tau * a) * t,
      -0.088 - 0.164 * t - 0.112 * sin(t * 2.7) + 0.035 * a * a + crease,
    ]
  }
  for (const s of [-1, 1]) {
    surface(parent, m.cloth, 28, 12, (u, t) => shape(s, u, t))
    for (const level of [0.956, 0.986]) {
      surface(parent, m.trim, 28, 1, (u, t) => {
        const [x, y, z] = shape(s, u, level + t * 0.008)
        return [x, y, z - 0.003]
      })
    }
    cord(
      parent,
      m.trim,
      Array.from({ length: 10 }, (_, i) => shape(s, 1, i / 9)),
      0.005,
      16,
    )
    if (style === 'Divided')
      cord(
        parent,
        m.trim,
        Array.from({ length: 10 }, (_, i) => shape(s, 0, i / 9)),
        0.005,
      )
  }
  if (style === 'Royal') {
    const badge = group(parent, [0, 1.255, -0.205])
    badge.rotation.x = 0.32
    cutGem(badge, m.trim, [0, 0, 0], [0.083, 0.165, 0.009])
    cutGem(badge, m.clothDark, [0, 0, -0.008], [0.063, 0.122, 0.006])
    cutGem(badge, m.trim, [0, 0, -0.014], [0.022, 0.08, 0.008])
  }
}

export function torso(parent: Parent, look: Look, m: Materials) {
  const style = look.gear.chest
  const hard = style === 'Cuirass' || style === 'Scale'
  const wrap = style === 'Wrap'
  loft(parent, m.hideDark, [
    [0.885, 0.159, 0.119],
    [0.99, 0.166, 0.11],
    [1.144, 0.136, 0.092],
    [1.35, 0.171, 0.112],
    [1.54, 0.184, 0.086],
    [1.616, 0.078, 0.073],
  ])
  loft(
    parent,
    hard ? m.armor : m.clothDark,
    [
      [1.046, 0.164, 0.119],
      [1.159, 0.151, 0.112],
      [1.285, 0.174, 0.121],
      [1.405, 0.207, 0.142, 0.009],
      [1.49, 0.222, 0.132],
      [1.556, 0.208, 0.111, -0.002],
      [1.606, 0.105, 0.097],
    ],
    28,
  )
  if (hard) {
    for (let i = 0; i < 4; i++) {
      const y = 1.069 + i * 0.059,
        w = 0.161 + i * 0.005
      const angle = (a: number, _j: number, [x, yy, z]: Point): Point => [x, yy - 0.033 * Math.max(cos(a), 0) ** 3, z]
      loft(
        parent,
        i % 2 ? m.armorLight : m.armor,
        [
          [y, w + 0.007, 0.128],
          [y + 0.021, w + 0.008, 0.128],
          [y + 0.086, w + 0.003, 0.124],
        ],
        22,
        angle,
      )
      loft(
        parent,
        i === 3 ? m.trim : m.trimDark,
        [
          [y, w + 0.009, 0.13],
          [y + 0.008, w + 0.009, 0.13],
        ],
        22,
        angle,
      )
    }
    for (const s of [-1, 1]) {
      const chest = group(parent, [s * 0.093, 1.411, 0.093])
      chest.rotation.z = s * 0.163
      ball(chest, m.armorLight, [0, 0, 0], [0.115, 0.11, 0.08], 20)
      for (let j = 0; j < 3; j++) {
        const d = j * 0.026
        cord(
          parent,
          j === 0 ? m.trim : m.trimDark,
          [
            [s * 0.006, 1.293 + d, 0.148],
            [s * 0.093, 1.348 + d, 0.178],
            [s * 0.189, 1.409 + d, 0.144],
            [s * 0.205, 1.457 + d, 0.092],
          ],
          0.006,
        )
      }
    }
    if (style === 'Scale') {
      for (let i = 0; i < 7; i++) {
        const angle = (i - 3) * 0.315
        const local = group(parent, [0.205 * sin(angle), 1.455, 0.171 * cos(angle) + 0.005])
        local.rotation.y = angle
        cutGem(local, m.trim, [0, 0, 0], [0.042, 0.066, 0.007])
        cutGem(local, m.armor, [0, 0.006, 0.007], [0.035, 0.053, 0.005])
      }
    }
    jewel(parent, m, [0, 1.437, 0.181], 1.28)
  } else if (wrap) {
    for (const s of [1, -1]) {
      const shape = (u: number, t: number): Point => {
        const x = s * mix(-0.11, 0.156, t) + (u - 0.5) * 0.084
        return [x, 1.133 + 0.42 * t, 0.148 - 0.021 * cos(5.4 * t) - 0.049 * (x / 0.176) ** 2 + (s < 0 ? 0.009 : 0)]
      }
      surface(parent, m.armor, 5, 16, shape)
      for (const u of [0, 1])
        cord(
          parent,
          m.trim,
          Array.from({ length: 8 }, (_, j) => shape(u, j / 7)),
          0.004,
        )
    }
    jewel(parent, m, [0, 1.359, 0.181], 0.9)
  } else {
    for (const s of [-1, 1]) {
      cord(
        parent,
        m.armorLight,
        [
          [s * 0.053, 1.126, 0.122],
          [s * 0.082, 1.316, 0.133],
          [s * 0.116, 1.473, 0.138],
          [s * 0.135, 1.583, 0.05],
        ],
        0.022,
      )
      for (let i = 0; i < 6; i++)
        ball(parent, m.trim, [s * 0.027, 1.206 + i * 0.055, 0.13 + 0.024 * sin(i * 0.53)], [0.007, 0.007, 0.006], 8)
    }
    for (let i = 0; i < 5; i++) {
      const y = 1.206 + i * 0.055,
        z = 0.13 + 0.024 * sin(i * 0.53)
      for (const s of [-1, 1]) rod(parent, m.hide, [s * 0.027, y, z], [-s * 0.027, y + 0.055, z + 0.003], 0.003)
    }
  }
  loft(parent, m.skin, [
    [1.54, 0.079, 0.077],
    [1.65, 0.066, 0.066],
    [1.731, 0.064, 0.061],
  ])
  if (look.gear.shoulders === 'Mantle' || look.gear.head === 'Hood') {
    for (let i = 0; i < 3; i++) {
      const ring = ball(
        parent,
        i === 1 ? m.clothDark : m.cloth,
        [0, 1.546 + i * 0.041, 0.005],
        [0.224 - i * 0.035, 0.066, 0.155 - i * 0.018],
      )
      ring.rotation.z = (i - 1) * 0.142
    }
    jewel(parent, m, [0.102, 1.557, 0.139], 0.78)
  } else {
    loft(parent, m.armorDark, [
      [1.544, 0.187, 0.134],
      [1.59, 0.131, 0.118],
      [1.641, 0.101, 0.092],
    ])
    rim(parent, m.trim, 1.641, 0.103, 0.094)
    rim(parent, m.trimDark, 1.607, 0.13, 0.116)
    jewel(parent, m, [0, 1.566, 0.139], 0.68)
  }
  for (const s of [-1, 1]) {
    cord(
      parent,
      m.trim,
      [
        [s * 0.012, 1.568, 0.128],
        [s * 0.071, 1.548, 0.139],
        [s * 0.138, 1.552, 0.107],
        [s * 0.204, 1.57, 0.074],
      ],
      0.005,
      9,
    )
    ball(parent, m.trim, [s * 0.179, 1.548, 0.09], [0.029, 0.029, 0.012], 12)
    cutGem(parent, m.gem, [s * 0.179, 1.548, 0.102], [0.012, 0.02, 0.008])
  }
}

export function skirt(parent: Parent, look: Look, m: Materials) {
  const style = look.gear.waist
  const long = style === 'Long robe'
  const split = style === 'Split coat'
  const plates = style === 'Tassets'
  const length = long ? 0.937 : split ? 0.73 : plates ? 0.309 : 0.414
  const sweep = long ? 0.207 : split ? 0.194 : 0.104
  const shape = (a: number, t: number, offset = 0): Point => {
    const flare = sweep * t ** 0.82
    const ripple = (0.003 + 0.012 * t) * sin(a * 14 + t * 1.3) + offset
    const lift = split ? 0.25 * Math.max(0, cos(a)) ** 2 : 0
    return [
      (0.171 + flare + ripple) * sin(a),
      1.094 - t * (length - lift + 0.014 * cos(6 * a)),
      (0.131 + flare * 0.61 + ripple) * cos(a) - 0.014 * t,
    ]
  }
  const limit = split ? 0.405 : plates ? 0.12 : 0
  surface(parent, plates ? m.hideDark : m.armor, 52, 10, (u, t) => shape(mix(limit, tau - limit, u), 1 - t), !limit)
  if (!plates) {
    for (const y of [0.93, 0.982]) {
      surface(parent, m.trim, 52, 1, (u, t) => shape(mix(limit, tau - limit, u), y - 0.012 * t, 0.003), !limit)
    }
    const panels = long ? 8 : 6
    for (let i = 0; i < panels; i++) {
      const a = (i / panels) * tau
      if (split && !i) continue
      const cover = (u: number, t: number) =>
        shape(a + (u - 0.5) * (0.64 - 0.25 * t), 0.837 * t - 0.052 * t * Math.abs(u - 0.5), 0.016)
      surface(parent, i % 2 ? m.clothDark : m.cloth, 6, 6, cover)
      for (const edge of [0, 1])
        cord(
          parent,
          m.trimDark,
          Array.from({ length: 6 }, (_, j) => cover(edge, j / 5)),
          0.003,
          8,
        )
    }
    if (split)
      for (const d of [limit, tau - limit])
        cord(
          parent,
          m.trim,
          Array.from({ length: 8 }, (_, j) => shape(d, j / 7, 0.009)),
          0.008,
        )
  } else {
    for (let i = 0; i < 10; i++) {
      const angle = (i * tau) / 10
      const cover = (u: number, t: number) =>
        shape(angle + (u - 0.5) * 0.574, t * (1.008 - 0.136 * Math.abs(u - 0.5)), 0.013)
      surface(parent, i % 2 ? m.armorLight : m.armor, 6, 5, cover)
      for (const edge of [0, 1]) cord(parent, m.trimDark, [cover(edge, 0), cover(edge, 0.48), cover(edge, 1)], 0.004, 8)
      for (let k = 0; k < 3; k++) {
        const t = 1 - 0.225 * k
        cord(parent, k ? m.trimDark : m.trim, [cover(0, t), cover(0.5, t), cover(1, t)], 0.0045, 8)
      }
    }
  }
  loft(parent, m.hide, [
    [1.032, 0.201, 0.154],
    [1.087, 0.188, 0.144],
    [1.135, 0.179, 0.137],
  ])
  rim(parent, m.trim, 1.038, 0.204, 0.156)
  rim(parent, m.trim, 1.123, 0.186, 0.142)
  for (const s of [-1, 1]) {
    for (let i = 1; i <= 5; i++) {
      const a = s * i * 0.48
      ball(parent, m.trim, [sin(a) * 0.194, 1.081, cos(a) * 0.15], [0.007, 0.008, 0.007], 8)
    }
    if (style !== 'Tassets') {
      cord(
        parent,
        m.trim,
        [
          [0, 1.074, 0.159],
          [s * 0.088, 0.997, 0.169],
          [s * 0.17, 1.019, 0.105],
          [s * 0.19, 1.08, 0.031],
        ],
        0.004,
      )
    }
  }
  jewel(parent, m, [0, 1.083, 0.163], 1.13)
  if (!split) {
    const sash = (u: number, t: number): Point => [
      (u - 0.5) * (0.118 - 0.026 * t) + 0.014 * t,
      1.044 - t * (0.44 - 0.104 * Math.abs(u - 0.5)),
      0.166 + 0.056 * t + 0.013 * sin(4 * t),
    ]
    surface(parent, m.cloth, 6, 8, sash)
    for (const edge of [0, 1])
      cord(
        parent,
        m.trim,
        Array.from({ length: 5 }, (_, i) => sash(edge, i / 4)),
        0.004,
      )
    cutGem(parent, m.trim, [0.01, 0.724, 0.218], [0.029, 0.065, 0.006])
    cutGem(parent, m.gem, [0.01, 0.724, 0.223], [0.015, 0.043, 0.005])
  }
}

export function shoulder(parent: Parent, s: number, look: Look, m: Materials) {
  const style = look.gear.shoulders
  if (style === 'None' || style === 'Mantle') return
  const g = group(parent, [s * 0.243, 1.494, 0])
  g.rotation.z = s * 0.33
  for (let i = 0; i < 3; i++) {
    const y = 0.009 - i * 0.058
    const w = 0.127 - i * 0.011
    const d = 0.159 - i * 0.012
    loft(
      g,
      i % 2 ? m.armorLight : m.armor,
      [
        [y, w, d],
        [y + 0.027, w * 0.968, d * 0.968],
        [y + 0.071, w * 0.75, d * 0.77],
        [y + 0.096, 0.024, 0.038],
      ],
      18,
    )
    rim(g, m.trim, y, w + 0.004, d + 0.004, 0.014)
  }
  ball(g, m.armor, [0, 0.063, 0], [0.1, 0.051, 0.113])
  jewel(g, m, [0, 0.024, 0.155], 0.7)
  if (style === 'Leaves') {
    for (let i = 0; i < 5; i++) {
      const leaf = group(g, [s * (0.035 + i * 0.011), 0.067, 0.084 - i * 0.044])
      leaf.rotation.z = -s * (0.79 + i * 0.18)
      leaf.rotation.x = (2 - i) * 0.266
      cutGem(leaf, m.trim, [0, 0.055, 0], [0.024, 0.103, 0.038])
      cutGem(leaf, m.cloth, [0.009 * s, 0.059, 0.006], [0.02, 0.089, 0.033])
    }
  } else if (style === 'Spikes') {
    for (let i = 0; i < 3; i++) {
      const z = (i - 1) * 0.071
      rod(g, m.trim, [s * 0.063, 0.044, z], [s * 0.16, 0.16 - 0.24 * Math.abs(z), z * 1.7], 0.036, 0.001, 8)
    }
  }
}
