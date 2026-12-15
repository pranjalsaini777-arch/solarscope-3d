// Illustrative screening defaults. Yield varies by assumed panel orientation,
// before applying separate shade and system losses. All ratings are sample inputs.
export const assumptions = {
  density: 0.16, // kWp per usable m²
  capacityLimit: 120, // kWp
  systemFactor: 0.85,
  areaTarget: 600, // usable m² for full points
  yieldTarget: 1800, // annual kWh per kWp for full points
  weights: { area: 35, sun: 25, shade: 20, roof: 10, access: 10 },
  thresholds: { high: 70, medium: 45 },
} as const

export type Profile = {
  usablePct: number
  shadePct: number
  specificYield: number
  roofPct: number
  accessPct: number
  accessUnknown?: boolean
  layout: string
  access: string
  reason: string
  constraint: string
  question: string
}

const files = import.meta.glob<Profile>('./sites/POR-*.json', {
  eager: true,
  import: 'default',
})

export const profiles: Record<string, Profile> = Object.fromEntries(
  Object.entries(files).map(([path, profile]) => [path.slice('./sites/'.length, -5), profile]),
)
