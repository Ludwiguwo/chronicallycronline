import { Group } from 'three'
import { shoulder, cloak, skirt, torso } from './armor'
import { head } from './head'
import {
  ball,
  between,
  cord,
  cutGem,
  group,
  jewel,
  loft,
  materials,
  rim,
  rod,
  type Materials,
  type Parent,
  type Point,
} from './geometry'
import { visibleGear, type Look } from './lookModel'

function leg(root: Parent, s: number, look: Look, m: Materials) {
  const guard = look.pose === 'Guard'
  const stride = look.pose === 'Stride'
  const greaves = look.gear.boots === 'Greaves'
  const wrapped = look.gear.boots === 'Wrapped'
  const shift = s * (stride ? 0.111 : guard ? 0.072 : 0.031)
  const footX = s * (guard ? 0.216 : stride ? 0.136 : 0.158)
  const hip: Point = [s * 0.088, 0.945, 0]
  const knee: Point = [s * (guard ? 0.169 : 0.127), 0.526, 0.038 + shift * 0.67]
  const ankle: Point = [footX, 0.106, shift]
  const upper = between(root, knee, hip)
  loft(
    upper.g,
    m.under,
    [
      [-0.03, 0.073, 0.071],
      [0.06, 0.081, 0.082],
      [0.238, 0.095, 0.105],
      [0.38, 0.096, 0.105],
      [upper.length + 0.031, 0.075, 0.078],
    ],
    16,
  )
  const { g, length } = between(root, ankle, knee)
  loft(
    g,
    m.hide,
    [
      [-0.058, 0.061, 0.071],
      [0.03, 0.053, 0.063],
      [length * 0.52, 0.079, 0.086],
      [length * 0.82, 0.073, 0.083],
      [length, 0.073, 0.073],
    ],
    16,
  )
  if (greaves) {
    loft(
      g,
      m.armor,
      [
        [0.034, 0.063, 0.071],
        [0.24, 0.088, 0.097],
        [0.345, 0.087, 0.094],
        [0.395, 0.078, 0.079],
      ],
      16,
    )
    cord(
      g,
      m.trim,
      [
        [0, 0.041, 0.073],
        [0, 0.232, 0.101],
        [0, 0.39, 0.09],
      ],
      0.009,
    )
    rim(g, m.trim, 0.033, 0.066, 0.073)
    rim(g, m.trim, 0.337, 0.09, 0.097)
  } else if (wrapped) {
    for (let i = 0; i < 8; i++) {
      const radius = 0.066 + Math.min(i, 5) * 0.004
      rim(g, i % 2 ? m.clothDark : m.cloth, 0.054 + i * 0.036, radius, radius + 0.013, 0.044).rotation.z = s * 0.102
    }
    rim(g, m.trim, 0.321, 0.091, 0.101)
  } else {
    for (const y of [0.087, 0.268, 0.311]) {
      const w = y < 0.15 ? 0.069 : 0.089
      rim(g, m.hideDark, y, w, w + 0.008, 0.03)
      cutGem(g, m.trim, [s * w, y, 0.005], [0.009, 0.017, 0.024])
    }
  }
  ball(root, greaves ? m.armorLight : m.hideDark, knee, [0.087, 0.097, 0.097])
  if (greaves) jewel(root, m, [knee[0], knee[1], knee[2] + 0.096], 0.82)
  const boot = group(root, ankle)
  boot.rotation.y = 0.196 * s
  ball(boot, m.hideDark, [0, -0.076, 0.046], [0.076, 0.034, 0.146])
  ball(boot, m.hide, [0, -0.035, 0.037], [0.074, 0.06, 0.134])
  ball(boot, greaves ? m.armor : m.hide, [0, -0.043, 0.121], [0.073, 0.045, 0.089])
  rim(boot, greaves ? m.trim : m.hideDark, 0.017, 0.066, 0.08, 0.019)
}

function weapon(parent: Parent, look: Look, m: Materials) {
  const type = look.gear.weapon
  if (type === 'None') return
  const g = group(parent)
  g.rotation.z = look.pose === 'Guard' ? 0.11 : look.pose === 'Stride' ? -0.093 : -0.025
  g.rotation.x = look.pose === 'Guard' ? -0.23 : -0.065
  if (type === 'Sword') {
    rod(g, m.hide, [0, -0.121, 0], [0, 0.152, 0], 0.022)
    cutGem(g, m.trim, [0, 0.156, 0], [0.034, 0.049, 0.034])
    cutGem(g, m.gem, [0, 0.174, 0.017], [0.02, 0.024, 0.021])
    cord(
      g,
      m.trim,
      [
        [-0.156, -0.174, 0],
        [-0.088, -0.119, 0],
        [0, -0.134, 0],
        [0.088, -0.119, 0],
        [0.156, -0.174, 0],
      ],
      0.02,
    )
    loft(
      g,
      m.steel,
      [
        [-0.876, 0.001, 0.001],
        [-0.755, 0.036, 0.012],
        [-0.256, 0.048, 0.019],
        [-0.159, 0.062, 0.022],
        [-0.125, 0.046, 0.017],
      ],
      4,
    )
    loft(
      g,
      m.armorDark,
      [
        [-0.738, 0.001, 0.016],
        [-0.206, 0.021, 0.022],
        [-0.144, 0.022, 0.023],
      ],
      4,
    )
    jewel(g, m, [0, -0.136, 0.022], 1.09)
    return
  }
  if (type === 'Bow') {
    for (const s of [-1, 1]) {
      const end: Point = [0.039, 0.769 * s, -0.203]
      cord(g, m.hide, [[0, 0, 0], [-0.023, 0.273 * s, 0.054], [-0.051, 0.503 * s, -0.026], end], 0.023, 18)
      cord(g, m.trim, [[0, 0, 0.02], [-0.023, 0.273 * s, 0.074], [-0.051, 0.503 * s, -0.006], end], 0.006, 18)
      rod(g, m.bone, end, [0.055, 0, -0.204], 0.0016)
      cutGem(g, m.trim, [-0.021, 0.239 * s, 0.048], [0.042, 0.118, 0.043])
      cutGem(g, m.gem, [-0.021, 0.24 * s, 0.077], [0.018, 0.061, 0.023])
    }
    return
  }
  const hammer = type === 'Hammer'
  const high = hammer ? 0.604 : 0.834
  rod(g, m.hideDark, [0, -0.834, 0], [0, high, 0], 0.018, 0.023)
  for (const y of [-0.801, -0.28, -0.132, 0.122, 0.43, high - 0.083]) rim(g, m.trim, y, 0.026, 0.026, 0.031)
  cutGem(g, m.trim, [0, -0.843, 0], [0.028, 0.051, 0.028])
  if (hammer) {
    for (const s of [-1, 1]) {
      const side = group(g, [0, high, 0])
      side.rotation.z = -Math.PI * 0.5 * s
      loft(
        side,
        m.armor,
        [
          [0, 0.105, 0.093],
          [0.086, 0.092, 0.09],
          [0.151, 0.133, 0.123],
          [0.181, 0.119, 0.113],
          [0.186, 0.001, 0.001],
        ],
        8,
      )
      rim(side, m.trim, 0.147, 0.138, 0.13, 0.021)
    }
    jewel(g, m, [0, high, 0.107], 1.7)
  } else if (type === 'Spear') {
    loft(
      g,
      m.steel,
      [
        [0.746, 0.024, 0.022],
        [0.81, 0.067, 0.028],
        [0.874, 0.063, 0.019],
        [1.135, 0.002, 0.001],
      ],
      4,
    )
    jewel(g, m, [0, 0.833, 0.024], 0.93)
    cord(
      g,
      m.cloth,
      [
        [0, 0.746, 0],
        [-0.074, 0.693, 0],
        [-0.114, 0.535, -0.111],
        [-0.073, 0.402, -0.174],
      ],
      0.023,
    )
  } else {
    for (const s of [-1, 1]) {
      cord(
        g,
        m.trim,
        [
          [0, 0.748, 0],
          [s * 0.102, 0.829, 0],
          [s * 0.088, 0.941, 0],
          [s * 0.018, 1.008, 0],
        ],
        0.018,
      )
      rod(g, m.trim, [s * 0.093, 0.865, 0], [s * 0.188, 0.96, -0.042], 0.026, 0.002)
    }
    cutGem(g, m.gem, [0, 0.884, 0], [0.067, 0.106, 0.067])
    cutGem(g, m.trim, [0, 1.013, 0], [0.024, 0.055, 0.024])
  }
}

// The free arm can gesture while the other hand keeps its weapon grip.
export function armPoints(s: number, pose: Look['pose']): { start: Point; elbow: Point; hand: Point } {
  const guard = pose === 'Guard'
  const stride = pose === 'Stride'
  const start: Point = [s * 0.239, 1.482, 0.007]
  if (s > 0) {
    if (pose === 'Wave') return { start, elbow: [0.461, 1.336, 0.125], hand: [0.481, 1.632, 0.205] }
    if (pose === 'Oath') return { start, elbow: [0.32, 1.247, 0.157], hand: [0.092, 1.433, 0.2] }
  }
  const elbow: Point = [s * (guard ? 0.358 : 0.308), 1.209, guard ? 0.022 : -0.034]
  const hand: Point =
    s < 0
      ? [-(guard ? 0.466 : 0.403), guard ? 1.066 : 0.926, guard ? 0.307 : stride ? 0.164 : 0.113]
      : [guard ? 0.203 : stride ? 0.284 : 0.355, guard ? 1.104 : 0.937, guard ? 0.26 : stride ? 0.173 : 0.072]
  return { start, elbow, hand }
}

function openGlove(glove: Parent, m: Materials, wave: boolean) {
  // The thumb is on the inner edge for a palm facing the viewer and points
  // upward when the palm turns inward to rest on the breastplate.
  glove.rotation.set(wave ? 0.14 : -0.07, wave ? -0.12 : Math.PI, wave ? -0.19 : -1.05, 'YXZ')
  ball(glove, m.hide, [0, 0.036, 0], [0.046, 0.059, 0.025])
  ball(glove, m.hideDark, [0, 0.037, -0.017], [0.041, 0.043, 0.015])
  cutGem(glove, m.trim, [0, 0.039, -0.032], [0.019, 0.028, 0.004])
  const heights = [0.074, 0.083, 0.077, 0.06]
  heights.forEach((length, i) => {
    const root: Point = [(i - 1.5) * 0.02, 0.076 - (i === 3 ? 0.009 : 0), 0]
    const spread = (i - 1.5) * (wave ? 0.014 : 0.003)
    const joint: Point = [root[0] + spread * 0.5, root[1] + length * 0.53, 0.004]
    const tip: Point = [root[0] + spread, root[1] + length, wave ? 0.013 : 0.006]
    rod(glove, m.hide, root, joint, 0.011, 0.0095)
    ball(glove, m.hide, joint, [0.0095, 0.0095, 0.0095], 8)
    rod(glove, m.hide, joint, tip, 0.0095, 0.0078)
    ball(glove, m.hide, tip, [0.0078, 0.008, 0.0078], 8)
  })
  const thumb: Point = [wave ? -0.072 : -0.055, 0.084, 0.018]
  const joint: Point = [wave ? -0.056 : -0.045, 0.054, 0.013]
  rod(glove, m.hide, [-0.025, 0.021, 0.006], joint, 0.019, 0.013)
  ball(glove, m.hide, joint, [0.013, 0.013, 0.013], 8)
  rod(glove, m.hide, joint, thumb, 0.013, 0.01)
  ball(glove, m.hide, thumb, [0.01, 0.01, 0.01], 8)
}

function arm(root: Parent, s: number, look: Look, m: Materials) {
  const { start, elbow, hand } = armPoints(s, look.pose)
  const sleeve = between(root, elbow, start)
  loft(
    sleeve.g,
    m.clothDark,
    [
      [-0.01, 0.058, 0.061],
      [0.079, 0.066, 0.063],
      [0.104, 0.074, 0.074],
      [0.206, 0.079, 0.081],
      [sleeve.length, 0.088, 0.092],
    ],
    16,
  )
  ball(root, m.clothDark, start, [0.091, 0.089, 0.092])
  ball(root, m.hideDark, elbow, [0.069, 0.069, 0.069])
  const gauntlet = between(root, hand, elbow)
  const forearm = gauntlet.g,
    length = gauntlet.length
  loft(
    forearm,
    m.hide,
    [
      [0, 0.048, 0.045],
      [0.07, 0.049, 0.046],
      [length * 0.73, 0.065, 0.066],
      [length, 0.063, 0.062],
    ],
    14,
  )
  const metal = look.gear.chest === 'Cuirass' || look.gear.chest === 'Scale'
  loft(
    forearm,
    metal ? m.armor : m.hideDark,
    [
      [0.057, 0.057, 0.056],
      [0.16, 0.065, 0.072],
      [length - 0.044, 0.079, 0.076],
    ],
    16,
  )
  rim(forearm, m.trim, 0.066, 0.059, 0.059)
  rim(forearm, m.trim, length - 0.044, 0.08, 0.078, 0.021)
  if (metal) cutGem(forearm, m.trim, [s * 0.06, 0.155, 0.029], [0.014, 0.078, 0.029])
  else for (let j = 0; j < 3; j++) rim(forearm, m.cloth, 0.104 + 0.029 * j, 0.065, 0.068, 0.025).rotation.z = 0.238
  const glove = group(root, hand)
  if (s > 0 && (look.pose === 'Wave' || look.pose === 'Oath')) openGlove(glove, m, look.pose === 'Wave')
  else {
    ball(glove, m.hide, [0, 0, 0], [0.048, 0.062, 0.055], 12)
    for (let i = 0; i < 4; i++) ball(glove, m.hide, [s * 0.011, 0.026 - i * 0.021, 0.039], [0.036, 0.013, 0.024], 8)
    ball(glove, m.hide, [-s * 0.03, 0.016, 0.03], [0.022, 0.028, 0.034], 10).rotation.z = -s * 0.51
    if (s < 0) weapon(glove, look, m)
  }
  shoulder(root, s, look, m)
}

export function createMannequin(source: Look) {
  const look = source.hidden?.length ? { ...source, gear: visibleGear(source) } : source
  const root = new Group()
  const m = materials(look)
  root.name = look.title
  root.scale.set(look.breadth / 100, look.height / 100, 1)
  cloak(root, look, m)
  for (const s of [-1, 1]) {
    leg(root, s, look, m)
    arm(root, s, look, m)
  }
  torso(root, look, m)
  skirt(root, look, m)
  head(root, look, m)
  root.updateMatrixWorld(true)
  return root
}
