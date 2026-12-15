import { describe, expect, it } from 'vitest'
import { assumptions, baseline, rankSites, tierFor } from './index'
import { profiles } from './profiles'

describe('Porur screening', () => {
  it('uses the projected footprints and explains every baseline score', () => {
    expect(baseline).toHaveLength(24)
    expect(baseline.map((s) => s.id).sort()).toEqual(Object.keys(profiles).sort())
    expect(baseline.filter((s) => s.tier === 'High')).toHaveLength(7)
    expect(baseline.filter((s) => s.tier === 'Medium')).toHaveLength(11)
    expect(baseline.filter((s) => s.tier === 'Needs review')).toHaveLength(6)
    expect(baseline[0]).toMatchObject({
      id: 'POR-04',
      footprintArea: 780,
      usableArea: 600.6,
      score: 92,
      confidence: 'Low',
    })
    for (const site of baseline) {
      expect(site.usableArea).toBeGreaterThan(0)
      expect(site.usableArea).toBeLessThanOrEqual(site.footprintArea)
      expect(site.annualKWh).toBeGreaterThan(0)
      expect(site.question).toMatch(/\?$/)
      expect(site.reason.length).toBeLessThanOrEqual(23)
      expect(site.factors.reduce((sum, f) => sum + f.max, 0)).toBe(100)
      expect(Math.round(site.factors.reduce((sum, f) => sum + f.points, 0))).toBe(site.score)
      expect(site.modified).toBe(false)
    }
  })

  it('applies the tier boundaries inclusively', () => {
    expect([0, 44, 45, 69, 70, 100].map(tierFor)).toEqual([
      'Needs review',
      'Needs review',
      'Medium',
      'Medium',
      'High',
      'High',
    ])
  })

  it('reorders the changed site without changing neighbours or baseline', () => {
    const changed = rankSites({ 'POR-04': { usablePct: 20, shadePct: 50 } })
    const site = changed.find((s) => s.id === 'POR-04')!
    expect(site.rank).toBeGreaterThan(3)
    expect(site.modified).toBe(true)
    expect(site.annualKWh).toBe(Math.round((156 * 0.16 * 1660 * 0.5 * 0.85) / 10) * 10)
    for (const other of changed.filter((s) => !s.modified)) {
      expect(other).toEqual({ ...baseline.find((s) => s.id === other.id), rank: other.rank })
    }
    expect(rankSites()).toEqual(baseline)
  })

  it('caps capacity and treats system efficiency as an energy input only', () => {
    const sites = rankSites({ 'POR-02': { usablePct: 100 }, 'POR-04': { systemFactor: 0.7 } })
    expect(sites.find((s) => s.id === 'POR-02')?.capacity).toBe(assumptions.capacityLimit)
    const adjusted = sites.find((s) => s.id === 'POR-04')!
    expect(adjusted.score).toBe(baseline[0].score)
    expect(adjusted.annualKWh).toBeLessThan(baseline[0].annualKWh)
    expect(adjusted.modified).toBe(true)
  })

  it('bounds inputs and returns zero energy for total shade or no usable space', () => {
    const sites = rankSites({ 'POR-01': { shadePct: 110 }, 'POR-02': { usablePct: -10 } })
    expect(
      sites
        .filter((s) => s.annualKWh === 0)
        .map((s) => s.id)
        .sort(),
    ).toEqual(['POR-01', 'POR-02'])
    expect(rankSites({ 'POR-04': { usablePct: NaN } })).toEqual(baseline)
  })
})
