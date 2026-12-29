// Pearl Abyss, Ship Upgrading (wiki 265), 27 Nov 2026. Individual
// specialization effects are separate from the complete +10 tables.
export const vehicleLabels = {
  speed: 'Movement speed',
  accel: 'Acceleration',
  turn: 'Turn',
  brake: 'Brake',
  dp: 'DP',
  eva: 'Evasion',
  hp: 'Max HP',
  stamina: 'Stamina',
  weight: 'Weight limit',
  power: 'Power',
  ram: 'Ram damage',
  cannon: 'Cannon damage',
  reload: 'Reload time',
  reduction: 'Damage reduction',
  durability: 'Durability',
  rations: 'Rations',
  equipmentDurability: 'Equipment durability',
  extra: 'Extra damage',
} as const
export type VehicleStat = keyof typeof vehicleLabels
export type VehicleBonus = Partial<Record<VehicleStat, number>>
export function vehicleUnit(k: VehicleStat) {
  return ['speed', 'accel', 'turn', 'brake', 'ram', 'reduction'].includes(k)
    ? '%'
    : k === 'weight'
      ? ' LT'
      : k === 'reload'
        ? ' sec'
        : ''
}
// prettier-ignore
export const falasi: Record<number,[VehicleStat,VehicleStat,[number,number][]]>={
  49780:[ 'speed', 'weight', [[2.5,550],[2.8,600],[3.1,660],[3.5,730],[3.9,810],[4.4,900],[4.9,1000],[5.5,1120],[6.2,1260],[7,1420],[8,1600]] ],
  49784:[ 'speed', 'hp', [[3,25000],[3.4,28000],[3.8,31500],[4.3,35500],[4.8,40000],[5.4,45000],[6,51000],[6.7,58000],[7.5,66000],[8.4,75000],[9.5,85000]] ],
  49788:[ 'speed', 'accel', [[4,1.5],[4.5,1.8],[5.1,2.1],[5.8,2.5],[6.5,2.9],[7.3,3.4],[8.2,3.9],[9.2,4.5],[10.3,5.2],[11.5,6],[13,7]] ],
  49792:[ 'speed', 'ram', [[3.2,3],[3.6,3.5],[4.1,4],[4.6,4.5],[5.2,5],[5.8,5.5],[6.5,6],[7.3,6.5],[8.2,7],[9.2,8],[10.5,10]] ],
  49781:[ 'accel', 'power', [[2.5,25000],[2.8,28000],[3.1,31500],[3.5,35500],[3.9,40000],[4.4,45000],[4.9,51000],[5.5,58000],[6.2,66000],[7,75000],[8,85000]] ],
  49785:[ 'accel', 'turn', [[3,1.5],[3.4,1.8],[3.8,2.1],[4.3,2.5],[4.8,2.9],[5.4,3.4],[6,3.9],[6.7,4.5],[7.5,5.2],[8.4,6],[9.5,7]] ],
  49789:[ 'accel', 'speed', [[4,1.5],[4.5,1.8],[5.1,2.1],[5.8,2.5],[6.5,2.9],[7.3,3.4],[8.2,3.9],[9.2,4.5],[10.3,5.2],[11.5,6],[13,7]] ],
  49793:[ 'accel', 'turn', [[3.2,2],[3.6,2.3],[4.1,2.7],[4.6,3.1],[5.2,3.6],[5.8,4.2],[6.5,4.8],[7.3,5.5],[8.2,6.3],[9.2,7.2],[10.5,8.5]] ],
  49778:[ 'cannon', 'reload', [[1200,-0.5],[1350,-0.6],[1520,-0.7],[1710,-0.8],[1920,-0.9],[2150,-1],[2410,-1.2],[2700,-1.4],[3020,-1.6],[3380,-1.8],[3800,-2]] ],
  49782:[ 'cannon', 'reload', [[1400,-0.7],[1580,-0.8],[1780,-0.9],[2000,-1.1],[2250,-1.3],[2520,-1.5],[2820,-1.7],[3160,-1.9],[3540,-2.2],[3960,-2.5],[4450,-2.8]] ],
  49786:[ 'cannon', 'reload', [[1300,-0.9],[1470,-1],[1650,-1.1],[1850,-1.3],[2080,-1.5],[2330,-1.7],[2610,-1.9],[2920,-2.1],[3270,-2.4],[3660,-2.7],[4100,-3]] ],
  49790:[ 'cannon', 'reload', [[1700,-1],[1920,-1.2],[2160,-1.4],[2430,-1.6],[2730,-1.8],[3060,-2],[3430,-2.3],[3840,-2.6],[4300,-2.9],[4820,-3.3],[5400,-3.8]] ],
  49779:[ 'dp', 'weight', [[12,550],[14,600],[16,660],[19,730],[22,810],[25,900],[29,1000],[33,1120],[38,1260],[43,1420],[50,1600]] ],
  49783:[ 'dp', 'hp', [[15,25000],[17,28000],[20,31500],[23,35500],[27,40000],[31,45000],[36,51000],[41,58000],[47,66000],[53,75000],[60,85000]] ],
  49787:[ 'dp', 'brake', [[13,1.5],[15,1.8],[17,2.1],[20,2.5],[23,2.9],[27,3.4],[31,3.9],[35,4.5],[40,5.2],[46,6],[52,7]] ],
  49791:[ 'dp', 'reduction', [[18,2],[21,2.3],[24,2.7],[28,3.1],[32,3.6],[37,4.2],[43,4.8],[49,5.5],[56,6.3],[64,7.2],[75,8.5]] ],
}
export const completedFalasi: Record<string, VehicleBonus> = {
  Advance: {
    speed: 23,
    accel: 15,
    turn: 21,
    brake: 21,
    extra: 55220,
    weight: 10500,
    dp: 190,
    reduction: 38.6,
    durability: 350000,
    rations: 250000,
    equipmentDurability: 200,
  },
  Balance: {
    speed: 23.5,
    accel: 20,
    turn: 23,
    brake: 23,
    extra: 60500,
    weight: 8500,
    dp: 190,
    reduction: 38.6,
    durability: 300000,
    rations: 300000,
    equipmentDurability: 200,
  },
  Volante: {
    speed: 28,
    accel: 20,
    turn: 18,
    brake: 18,
    extra: 66490,
    weight: 7500,
    dp: 190,
    reduction: 38.6,
    durability: 300000,
    rations: 250000,
    equipmentDurability: 200,
  },
  Valor: {
    speed: 25,
    accel: 17,
    turn: 18,
    brake: 18,
    extra: 72600,
    weight: 7500,
    dp: 190,
    reduction: 38.6,
    durability: 300000,
    rations: 300000,
    equipmentDurability: 200,
  },
}
// Training (wiki 72, 29 Oct 2026) lists Base and +10 only. Never
// extrapolate the intervening levels or transfer Earth values to Sea/Wind.
// prettier-ignore
export const horseBonuses:Record<number,[VehicleBonus,VehicleBonus]>={
  52601:[{dp:10},{dp:30}],52701:[{hp:225,stamina:1000,turn:1},{hp:360,stamina:3000,turn:3}],
  52801:[{eva:5,brake:1},{eva:15,brake:3}],
  52504:[{hp:450,accel:2},{hp:720,accel:5}],52604:[{dp:18},{dp:54}],
  52704:[{hp:450,stamina:2400,turn:2},{hp:720,stamina:7200,turn:5}],
  52804:[{eva:20,brake:2},{eva:40,brake:5}],52904:[{speed:2.5,turn:2},{speed:6.5,turn:2}],
  52506:[{hp:600,accel:3},{hp:1500,accel:8}],52606:[{dp:40,hp:300},{dp:105,hp:1200}],
  52706:[{hp:600,stamina:2500,turn:3},{hp:1500,stamina:10000,turn:8}],
  52806:[{eva:20,dp:10,brake:3},{eva:45,dp:35,brake:8}],
  52906:[{speed:3,turn:3,dp:5},{speed:8,turn:3,dp:20}],
  52509:[{dp:5,hp:600,accel:3},{dp:20,hp:1500,accel:8}],52609:[{dp:40,hp:450},{dp:105,hp:1800}],
  52709:[{hp:600,stamina:2750,turn:3},{hp:1500,stamina:12500,turn:8}],
  52809:[{eva:20,dp:10,hp:750,brake:3},{eva:45,dp:35,hp:1875,brake:8}],
  52909:[{stamina:2750,speed:3,turn:3},{stamina:12500,speed:8,turn:3}],
}
export function vehicleBonus(id: number, level: number): VehicleBonus | undefined {
  const row = falasi[id]
  if (row) {
    const pair = row[2][level]
    if (pair) return { [row[0]]: pair[0], [row[1]]: pair[1] }
  }
  if (level === 0 || level === 10) return horseBonuses[id]?.[level === 10 ? 1 : 0]
}
export const horseEffects = {
  Earth: [
    'Earth Slam · Charge area +70% and AP +50%',
    'Earth’s Echo · S: Fore Chop AP +50% and 60% knockdown in 3.5 m',
    'Earth’s Roar · +3 DR and evasion for up to 10 allies, 60 min',
  ],
  Wind: [
    'Wind Gust · Charge speed +30% and damage +50%',
    'Wind’s Echo · S: Fore Chop damage +50% and knockback damage +70% in 3.5 m',
    'Wind’s Roar · +5 AP for up to 10 allies, 60 min',
  ],
  Sea: [
    'Rising Tide · Charge AP +50% and enemy movement speed −20%',
    'Ocean’s Echo · Enemy attack and casting speed −20% in 3.5 m',
    'Ocean’s Roar · +100 HP and stamina for up to 10 allies, 60 min',
  ],
}
