import type { Build } from './build'
import { lifeSkills, type LifeSkill } from './lifeBuilderItems'
import { lifePiece, lifeStones } from './lifeBuilderModel'
import { stoneById, stoneIconId } from './lightstones'

// Pick Set can populate all four sockets before both artifacts are equipped.
// Those stones still appear on the wheel and contribute to Total Value, but
// have no parent item to receive their cost, stats or set bonuses yet.
export function plannedLightstones(b: Build) {
  const planned: {
    key: string
    index: number
    name: string
    icon: number
    id?: number
    skill?: LifeSkill
  }[] = []
  function add(id: number, index: number, skill?: LifeSkill) {
    const stone = stoneById[id]
    if (!stone) return
    planned.push({
      key: skill ? 'life-' + skill + '-lightstone' + (index + 1) : 'stone' + index,
      index,
      name: stone.name,
      icon: stoneIconId(id),
      id: id > 0 ? id : undefined,
      skill,
    })
  }
  if (b.kind === 'life') {
    const gear = b.lifeGear
    if (gear)
      for (const skill of lifeSkills) {
        lifeStones(gear, skill).forEach((id, i) => {
          if (id && !lifePiece(gear, skill, i < 2 ? 'artifact1' : 'artifact2')) add(id, i, skill)
        })
      }
  } else {
    b.stones.forEach((id, i) => {
      if (id && !b.artifacts[Math.floor(i / 2)]) add(id, i)
    })
  }
  return planned
}
