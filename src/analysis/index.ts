import { assumptions, profiles, type Profile } from './profiles'
import data from '../data/porur.json'
import { footprintArea } from '../study'

// Local projected coordinates are metres. Round the shoelace area once at import.
const buildings = data.candidates.map(({ id, polygon }) => ({
  id,
  area: Math.round(footprintArea(polygon)),
}))

export { assumptions }
export type Scenario = { usablePct: number; shadePct: number; systemFactor?: number }
export type Scenarios = Record<string, Partial<Scenario>>
export type Tier = 'High' | 'Medium' | 'Needs review'
export type Confidence = 'Low' | 'Medium' | 'High'

const { weights, thresholds, areaTarget, yieldTarget, density, capacityLimit } = assumptions

export function tierFor(score: number): Tier {
  return score >= thresholds.high ? 'High' : score >= thresholds.medium ? 'Medium' : 'Needs review'
}

function percentage(value: number | undefined, fallback: number) {
  if (value === undefined || !Number.isFinite(value)) return fallback
  return Math.max(0, Math.min(100, value))
}

function factor(label: string, max: number, fraction: number, description: string) {
  return { label, max, points: Math.min(1, fraction) * max, description }
}

function assess(id: string, footprintArea: number, profile: Profile, scenario: Partial<Scenario> = {}) {
  const { specificYield, roofPct, accessPct } = profile
  const usablePct = percentage(scenario.usablePct, profile.usablePct)
  const shadePct = percentage(scenario.shadePct, profile.shadePct)
  const adjustment = scenario.systemFactor ?? assumptions.systemFactor
  const systemFactor = Number.isFinite(adjustment)
    ? Math.max(0.5, Math.min(1, adjustment))
    : assumptions.systemFactor
  const roofChanged = usablePct !== profile.usablePct || shadePct !== profile.shadePct
  const modified = roofChanged || systemFactor !== assumptions.systemFactor
  const usableArea = (footprintArea * usablePct) / 100
  const capacity = Math.min(capacityLimit, usableArea * density)
  const unshaded = (100 - shadePct) / 100
  const annualKWh = Math.round((capacity * specificYield * unshaded * systemFactor) / 10) * 10

  const factors = [
    factor(
      'Usable area',
      weights.area,
      usableArea / areaTarget,
      `${usablePct}% of the footprint is available. A roof earns full points at ${areaTarget} m² of usable space.`,
    ),
    factor(
      'Sunlight',
      weights.sun,
      specificYield / yieldTarget,
      `Sample yield before losses is ${specificYield} kWh/kWp per year. Full points start at ${yieldTarget}.`,
    ),
    factor(
      'Shade',
      weights.shade,
      unshaded,
      `Shade reduces expected output by ${shadePct}%. The model credits the remaining ${100 - shadePct}%.`,
    ),
    factor(
      'Roof suitability',
      weights.roof,
      roofPct / 100,
      `Layout rating of ${roofPct}% assumes ${profile.layout}.`,
    ),
    factor(
      'Access',
      weights.access,
      accessPct / 100,
      `Access rating of ${accessPct}% assumes ${profile.access}.`,
    ),
  ]
  const score = Math.round(factors.reduce((sum, f) => sum + f.points, 0))
  // No candidate has a sourced solar resource or measured roof and shade inputs.
  const confidence: Confidence = 'Low'
  const confidenceReason =
    'Yield, roof use and shade are sample assumptions.' +
    (profile.accessUnknown ? ' Access details are missing.' : '')

  let { reason, constraint, question } = profile
  if (roofChanged) {
    if (usablePct === 0 || usableArea < areaTarget * 0.2) {
      reason = 'Limited usable space'
      constraint = 'The scenario leaves little space for panels.'
      question = 'How much space remains after setbacks and equipment?'
    } else if (shadePct >= 40) {
      reason = 'Heavy shade loss'
      constraint = `The scenario loses ${shadePct}% of output to shade.`
      question = 'Which obstructions shade the panel area during the day?'
    } else {
      reason =
        usableArea >= areaTarget * 0.75
          ? 'Large usable area'
          : shadePct <= 15
            ? 'Low shade loss'
            : 'Partial shade'
    }
  }

  return {
    id,
    footprintArea,
    usablePct,
    shadePct,
    systemFactor,
    modified,
    usableArea,
    specificYield,
    capacity,
    annualKWh,
    factors,
    score,
    tier: tierFor(score),
    confidence: confidence as Confidence,
    confidenceReason,
    reason,
    constraint,
    question,
  }
}

export function rankSites(scenarios: Scenarios = {}) {
  return buildings
    .map(({ id, area }) => assess(id, area, profiles[id], scenarios[id]))
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
    .map((site, index) => ({ ...site, rank: index + 1 }))
}

export type Site = ReturnType<typeof rankSites>[number]
export const baseline = rankSites()
