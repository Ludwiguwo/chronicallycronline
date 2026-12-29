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
import { facialFeatures, headAngles, type Look } from './lookModel'
import { earDetails, eyeDetails, faceDetails, mouthDetails, tiedHair } from './faceDetails'

function face(g: Parent, m: Materials, look: Look) {
  const jaw = look.jaw / 100
  const features = facialFeatures(look)
  loft(
    g,
    m.skin,
    [
      [-0.005, 0.014, 0.028, 0.041],
      [0.006, 0.035 * jaw, 0.054, 0.039],
      [0.028, 0.057 * jaw, 0.071, 0.024],
      [0.066, 0.08, 0.09, 0.01],
      [0.086, 0.092, 0.096, 0.003],
      [0.105, 0.093, 0.092, 0],
      [0.132, 0.095, 0.102, -0.003],
      [0.17, 0.094, 0.1, -0.005],
      [0.208, 0.073, 0.075, -0.01],
      [0.227, 0.02, 0.031, -0.01],
    ],
    32,
  )
  for (const s of [-1, 1]) {
    ball(g, m.skin, [s * 0.093, 0.089, -0.002], [0.015, 0.032, 0.016]).rotation.z = -s * 0.12
    ball(g, m.blush, [s * 0.098, 0.092, 0.007], [0.009, 0.019, 0.009])
    earDetails(g, m, features, s)
    faceDetails(g, m, features, s)
    const spacing = features.spacing / 100
    const eye = group(g, [s * 0.037 * spacing, 0.106, 0.085 - 0.016 * (spacing - 1)])
    const size = features.eyeSize / 100
    eye.scale.set(size, size, 1)
    eye.rotation.y = s * 0.42 * spacing
    eye.rotation.z = s * 0.07
    eyeDetails(eye, m, features, s)
  }
  const nose = group(g)
  nose.scale.x = features.nose / 100
  loft(
    nose,
    m.skin,
    [
      [0.066, 0.009, 0.006, 0.097],
      [0.073, 0.012, 0.01, 0.101],
      [0.081, 0.009, 0.011, 0.1],
      [0.116, 0.007, 0.004, 0.094],
      [0.128, 0.01, 0.004, 0.092],
    ],
    14,
  )
  mouthDetails(g, m, features)
}

function hair(g: Parent, m: Materials, look: Look) {
  function hairline(angle: number, t: number, offset = 0): Point {
    const front = Math.max(0, cos(angle))
    const fall = mix(2.27, 1.14, front ** 1.3) + 0.05 * cos(3 * angle)
    const theta = 0.004 + fall * t
    const width = 0.108 + offset + sin(11 * angle + 2 * t) * 0.003
    return [
      sin(angle) * sin(theta) * width,
      0.128 + 0.126 * cos(theta),
      cos(angle) * sin(theta) * (width + 0.012) - 0.01,
    ]
  }
  surface(g, m.hair, 44, 10, (u, t) => hairline(u * tau, 1 - t), true)
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * tau
    const points = [0.11, 0.36, 0.66, 0.97].map((t) => hairline(a - 0.36 * (1 - t), t, 0.002))
    cord(g, i % 3 ? m.hair : m.hairLight, points, i % 3 ? 0.005 : 0.003, 8)
  }
  for (const s of [-1, 1]) {
    const coordinates: Point[] = [
      [s * 0.04, 0.232, 0.025],
      [s * 0.078, 0.185, 0.066],
      [s * 0.087, 0.129, 0.054],
      [s * 0.085, 0.084, 0.057],
    ]
    cord(g, m.hair, coordinates, 0.014)
    rod(g, m.hair, coordinates[3], [s * 0.077, 0.026, 0.057], 0.014, 0.0008)
  }
  if (look.hair === 'Flowing') {
    surface(g, m.hair, 34, 10, (u, t) => {
      const a = mix(1.46, 4.82, u)
      const wave = sin(a * 16 + t * 4) * 0.009
      return [
        sin(a) * (0.127 + wave - 0.019 * t),
        mix(-0.21 + 0.047 * cos(a * 7), 0.176, t),
        cos(a) * (0.112 + wave) - 0.012 - 0.116 * (1 - t),
      ]
    })
    for (let i = 0; i <= 12; i++) {
      const angle = 1.56 + i * 0.26
      cord(
        g,
        i % 2 ? m.hair : m.hairLight,
        [
          [0.078 * sin(angle), 0.19, 0.084 * cos(angle)],
          [0.108 * sin(angle), 0.096, 0.116 * cos(angle) - 0.016],
          [0.129 * sin(angle), -0.03, 0.12 * cos(angle) - 0.075],
          [0.13 * sin(angle), -0.169 + 0.035 * cos(angle * 7), 0.128 * cos(angle) - 0.128],
        ],
        i % 2 ? 0.014 : 0.004,
      )
    }
  } else if (look.hair === 'Braids') {
    for (const s of [-1, 1]) {
      for (let i = 0; i < 10; i++) {
        const t = i / 9
        const braid = ball(
          g,
          i % 2 ? m.hair : m.hairLight,
          [s * (0.101 + 0.02 * sin(Math.PI * t) + 0.006 * (i % 2)), 0.088 - 0.25 * t, -0.022 + t * 0.18],
          [0.022 - 0.009 * t, 0.032 - 0.01 * t, 0.023 - 0.008 * t],
          10,
        )
        braid.rotation.x = -0.58
        braid.rotation.z = i % 2 ? 0.44 : -0.44
      }
      ball(g, m.trim, [s * 0.106, -0.16, 0.155], [0.018, 0.012, 0.017], 10)
      cutGem(g, m.hair, [s * 0.106, -0.19, 0.163], [0.015, 0.035, 0.017])
    }
  } else if (look.hair === 'Ponytail' || look.hair === 'Twin buns') {
    tiedHair(g, m, look.hair === 'Twin buns')
  } else if (look.hair === 'Topknot') {
    ball(g, m.hair, [0, 0.245, -0.044], [0.055, 0.052, 0.059])
    rim(g, m.trim, 0.239, 0.052, 0.048, 0.014, -0.044)
    rod(g, m.trim, [-0.083, 0.252, -0.046], [0.083, 0.275, -0.046], 0.003, 0.005)
    cutGem(g, m.gem, [0.084, 0.275, -0.046], [0.01, 0.01, 0.01])
  }
}

function helm(g: Parent, m: Materials) {
  loft(
    g,
    m.armor,
    [
      [-0.005, 0.078, 0.099, 0.009],
      [0.04, 0.102, 0.116, 0.008],
      [0.134, 0.115, 0.129],
      [0.18, 0.109, 0.118, -0.001],
      [0.223, 0.083, 0.086, -0.005],
      [0.25, 0.04, 0.047, -0.005],
      [0.257, 0.003, 0.003, -0.005],
    ],
    28,
  )
  const visor = (a: number, y: number, offset: number): Point => [
    0.115 * sin(a),
    y + cos(a * 2) * 0.012,
    (0.14 + offset) * cos(a) + 0.002,
  ]
  surface(g, m.black, 28, 2, (u, t) => visor(mix(-1.43, 1.43, u), 0.086 + 0.032 * t, 0))
  for (const y of [0.086, 0.118])
    cord(
      g,
      m.trim,
      Array.from({ length: 11 }, (_, i) => visor(mix(-1.42, 1.42, i / 10), y, 0.003)),
      0.004,
    )
  for (const s of [-1, 1]) {
    cord(
      g,
      m.gem,
      [visor(s * 0.152, 0.101, 0.001), visor(s * 0.39, 0.101, 0.002), visor(s * 0.71, 0.104, 0.001)],
      0.003,
    )
    for (let j = 0; j < 3; j++) {
      const x = s * (0.024 + j * 0.016)
      rod(g, m.black, [x, 0.025 + j * 0.004, 0.125 - j * 0.005], [x, 0.071, 0.128 - j * 0.005], 0.003, 0.003, 6)
    }
    const ear = group(g, [s * 0.106, 0.113, -0.012])
    ear.rotation.z = -s * 0.5
    cutGem(ear, m.trim, [s * 0.005, 0.047, 0], [0.022, 0.136, 0.065])
    cutGem(ear, m.armorLight, [s * 0.015, 0.051, 0.003], [0.016, 0.111, 0.049])
    cutGem(ear, m.gem, [s * 0.026, 0.013, 0.012], [0.009, 0.033, 0.024])
  }
  cord(
    g,
    m.trim,
    [
      [0, -0.004, 0.113],
      [0, 0.095, 0.15],
      [0, 0.192, 0.12],
      [0, 0.253, 0.03],
      [0, 0.234, -0.07],
    ],
    0.01,
    18,
  )
  jewel(g, m, [0, 0.164, 0.136], 0.67)
  const crest = group(g, [0, 0.222, -0.008])
  loft(
    crest,
    m.cloth,
    [
      [0, 0.013, 0.071],
      [0.049, 0.022, 0.09, -0.028],
      [0.087, 0.017, 0.091, -0.057],
      [0.111, 0.005, 0.045, -0.093],
    ],
    14,
  )
  cord(
    crest,
    m.cloth,
    [
      [0, 0.097, -0.095],
      [0, 0.061, -0.151],
      [0, -0.043, -0.19],
      [0, -0.146, -0.182],
    ],
    0.024,
  )
}

function hood(g: Parent, m: Materials) {
  const shape = (u: number, t: number): Point => {
    const a = mix(0.59, tau - 0.59, u)
    const edge = Math.abs(2 * u - 1) ** 6
    const top = Math.max(0, (t - 0.73) / 0.27)
    const r = (0.175 - 0.04 * t) * Math.sqrt(1 - 0.99 * top * top)
    return [sin(a) * r, -0.112 + 0.412 * t - 0.014 * edge, (r + 0.014) * cos(a) + edge * (0.025 + 0.058 * t) - 0.026]
  }
  surface(g, m.cloth, 32, 14, shape)
  for (const side of [0, 1]) {
    const points = Array.from({ length: 12 }, (_, i) => shape(side, i / 11))
    cord(g, m.trim, points, 0.005, 16)
    cord(
      g,
      m.clothDark,
      points.map(([x, y, z]) => [x + (side ? -0.007 : 0.007), y, z - 0.009]),
      0.01,
      16,
    )
  }
  ball(g, m.cloth, [0, 0.223, -0.01], [0.123, 0.074, 0.147])
  cord(
    g,
    m.trim,
    [
      [-0.073, 0.209, 0.144],
      [0, 0.242, 0.15],
      [0.073, 0.209, 0.144],
    ],
    0.005,
  )
}

export function head(parent: Parent, look: Look, m: Materials) {
  const g = group(parent, [0, 1.655, 0.013])
  const { pitch, yaw, roll } = headAngles(look)
  g.rotation.set(pitch, yaw, roll, 'YXZ')
  g.scale.x = 1 / Math.sqrt(look.breadth / 100)
  if (look.gear.head === 'Great helm') {
    helm(g, m)
    return
  }
  face(g, m, look)
  hair(g, m, look.gear.head === 'Hood' ? { ...look, hair: 'Crop' } : look)
  if (look.gear.head === 'Hood') {
    hood(g, m)
    return
  }
  if (look.gear.head === 'None') return
  const crown = look.gear.head === 'Diadem'
  loft(
    g,
    m.trim,
    [
      [0.146, 0.111, 0.12, -0.005],
      [0.159, 0.115, 0.124, -0.006],
      [0.17, 0.111, 0.12, -0.006],
    ],
    32,
    (a, _j, [x, y, z]) => [x, y - 0.012 * cos(a * 4), z],
  )
  for (const s of [-1, 1]) {
    if (look.gear.head === 'Antlers') {
      const tip: Point = [s * 0.215, 0.371, -0.12]
      const branch: Point[] = [
        [s * 0.103, 0.151, -0.015],
        [s * 0.152, 0.209, -0.036],
        [s * 0.16, 0.268, -0.073],
        [s * 0.208, 0.322, -0.106],
        tip,
      ]
      branch.slice(1).forEach((p, i) => rod(g, m.bone, branch[i], p, 0.022 - i * 0.005, 0.016 - i * 0.005))
      rod(g, m.bone, branch[1], [s * 0.224, 0.279, -0.015], 0.014, 0.001)
      rod(g, m.bone, branch[2], [s * 0.131, 0.353, -0.043], 0.011, 0.001)
      rod(g, m.bone, branch[3], [s * 0.259, 0.346, -0.123], 0.009, 0.001)
      ball(g, m.trim, branch[0], [0.031, 0.034, 0.029], 10)
    }
    if (crown) {
      for (let i = 0; i < 4; i++) {
        const a = s * (0.28 + i * 0.322)
        const height = 0.095 - 0.014 * i
        const jewelBase = group(g, [sin(a) * 0.116, 0.163, cos(a) * 0.122])
        jewelBase.rotation.y = a
        jewelBase.rotation.x = 0.32
        cutGem(jewelBase, m.trim, [0, 0.035, 0], [0.024, height, 0.012])
        cutGem(jewelBase, m.gem, [0, 0.038, 0.007], [0.01, height * 0.53, 0.008])
      }
    }
  }
  jewel(g, m, [0, 0.16, 0.12], crown ? 0.84 : 0.55)
}
