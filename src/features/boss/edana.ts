import { domains, type Domain, type BuffData } from './reports'

// NA/EU Throne of Edana guide. Tax rates are hundredths of one percent.
function territory(name: string, baseBillions: number, priceMillions: number, basisPoints: number) {
  const price = priceMillions * 1_000_000
  return {
    name,
    base: baseBillions * 1_000_000_000,
    price,
    percent: basisPoints / 100,
    perScroll: (price * basisPoints) / 10_000,
  }
}

export const territories = {
  Jordine: territory('Aetherion Castle', 3, 50, 40),
  Rusalka: territory('Nymphamaré Castle', 5, 70, 30),
  Enslar: territory('Orbita Castle', 8, 80, 25),
  Cartian: territory('Tenebraum Castle', 10, 90, 25),
  Caphras: territory('Zephyros Castle', 15, 100, 25),
  Agris: territory('Aphrodon Temple', 17, 110, 30),
  Markthanan: territory('Hermesia Inner Castle', 19, 120, 35),
  Elion: territory('Magaia Temple', 19, 130, 40),
  Aal: territory('Aresion Temple', 23, 140, 45),
  Hadum: territory('Event Horizon', 25, 150, 50),
} satisfies Record<Domain, ReturnType<typeof territory>>

export const domainOptions = domains.map((domain) => ({
  value: domain,
  label: domain + ' · ' + territories[domain].name,
}))
export const contestDate = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})
export const buffLocation = ({ buff, place }: BuffData) =>
  buff === 'edana' ? (domainOptions.find((entry) => entry.value === place)?.label ?? place) : place

export function estimateTax(domain: Domain, sales: number) {
  if (!Number.isSafeInteger(sales) || sales < 0 || !Object.hasOwn(territories, domain)) return null
  const { base, perScroll } = territories[domain]
  const total = base + perScroll * sales
  return Number.isSafeInteger(total) ? total : null
}
