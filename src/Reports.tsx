import { useState } from 'react'
import { Bookmark, Download, Trash2 } from 'lucide-react'
import { assumptions as model, type Site } from './analysis'
import { area, capacity, decimal, Dialog, generation, IconButton, number, Score, tierLabel } from './ui'
import data from './data/porur.json'
import { studyBuildings } from './study'

function exportSurvey(sites: Site[]) {
  const rows = [
    [
      'Priority',
      'Building',
      'Score / 100',
      'Opportunity',
      'Confidence',
      'Rationale',
      'Check on site',
      'Constraint',
      'Usable m²',
      'Est. kWp',
      'Est. kWh/year',
      'Scenario',
      'Usable %',
      'Shade loss %',
      'System factor',
      'Sample kWh/kWp',
      'OSM way',
      'Source date',
      'Source',
    ],
    ...sites.map((s, i) => [
      i + 1,
      s.id,
      s.score,
      s.tier,
      s.confidence,
      s.reason,
      s.question,
      s.constraint,
      Math.round(s.usableArea),
      decimal(s.capacity),
      s.annualKWh,
      s.modified ? 'Modified' : 'Baseline',
      s.usablePct,
      s.shadePct,
      s.systemFactor,
      s.specificYield,
      data.candidates.find((c) => c.id === s.id)?.osmWay,
      data.sourceDate,
      data.source + ' (ODbL). Preliminary solar estimates from sample assumptions. Verify on site.',
    ]),
  ]
  const csv = rows
    .map((row) => row.map((cell) => '"' + String(cell).replaceAll('"', '""') + '"').join(','))
    .join('\r\n')
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'porur-survey-shortlist.csv'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

type Close = { onClose: () => void }
export function Shortlist({
  sites,
  remove,
  select,
  onClose,
}: Close & { sites: Site[]; remove: (id: string) => void; select: (id: string) => void }) {
  const total = sites.reduce((sum, s) => sum + s.annualKWh, 0)
  return (
    <Dialog title="Survey shortlist" onClose={onClose} wide>
      {!sites.length ? (
        <div className="no-sites">
          <Bookmark size={32} />
          <h3>Choose your first survey site</h3>
          <p>
            Bookmark a building in the ranking or add it from the site details. Your list stays in this
            tab for the session.
          </p>
          <button className="primary" onClick={onClose}>
            Explore rooftops
          </button>
        </div>
      ) : (
        <>
          <p>
            {sites.length} {sites.length === 1 ? 'site' : 'sites'} in score order · {number(total)} kWh
            estimated per year in total
          </p>
          <ol className="survey">
            {sites.map((s, i) => (
              <li key={s.id}>
                <div className="row">
                  <button onClick={() => select(s.id)}>
                    <span>{i + 1}.</span> {s.id} <Score site={s} />
                  </button>
                  <IconButton label={'Remove ' + s.id} onClick={() => remove(s.id)}>
                    <Trash2 />
                  </IconButton>
                </div>
                <p>
                  {s.reason} · {s.confidence} confidence{s.modified ? ' · Scenario estimate' : ''}
                </p>
                <strong>{s.question}</strong>
              </li>
            ))}
          </ol>
          <p className="subtle">
            Preliminary estimates with sample inputs. Confirm access, ownership, roof condition,
            structure and electrical connections on site.
          </p>
          <button className="primary" onClick={() => exportSurvey(sites)}>
            <Download size={17} />
            Download CSV
          </button>
        </>
      )}
    </Dialog>
  )
}

export function Compare({ site, sites, onClose }: Close & { site: Site; sites: Site[] }) {
  const others = sites.filter((s) => s.id !== site.id)
  const [id, setId] = useState(others[0].id)
  const pair = [site, others.find((s) => s.id === id)!]
  const rows: [string, (s: Site) => string][] = [
    ['Opportunity', (s) => s.tier],
    ['Confidence', (s) => s.confidence],
    ['Usable roof', area],
    ['Capacity', capacity],
    ['Annual energy', generation],
    ['Usable share', (s) => s.usablePct + '%'],
    ['Shade loss', (s) => s.shadePct + '%'],
    ['Efficiency', (s) => Math.round(s.systemFactor * 100) + '%'],
    ['Sample yield', (s) => number(s.specificYield) + ' kWh/kWp'],
    ['Main constraint', (s) => s.constraint],
  ]
  return (
    <Dialog title="Compare rooftops" onClose={onClose} wide>
      <p>
        Estimates use each building’s own assumptions. Check roof use, shade and yield before comparing
        output.
      </p>
      <table className="comparison">
        <thead>
          <tr>
            <th>Building</th>
            <th>{site.id}</th>
            <th>
              <select aria-label="Compare with" value={id} onChange={(e) => setId(e.target.value)}>
                {others.map((s) => (
                  <option key={s.id}>{s.id}</option>
                ))}
              </select>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th>Score</th>
            {pair.map((s) => (
              <td key={s.id}>
                <Score site={s} /> #{s.rank}
              </td>
            ))}
          </tr>
          <tr>
            <th>Estimate</th>
            {pair.map((s) => (
              <td key={s.id}>{s.modified ? 'Scenario' : 'Baseline'}</td>
            ))}
          </tr>
          {rows.map(([label, format]) => (
            <tr key={label}>
              <th>{label}</th>
              {pair.map((s) => (
                <td key={s.id}>{format(s)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Dialog>
  )
}

export function Explanation({ site: s, onClose }: Close & { site: Site }) {
  return (
    <Dialog title={s.id + ' · Why this score?'} onClose={onClose} wide>
      <p>
        <Score site={s} /> {tierLabel(s.tier)} · {s.confidence} confidence ·{' '}
        {s.modified ? 'Scenario estimate' : 'Baseline estimate'}
      </p>
      <p>
        {s.confidenceReason} {s.constraint}
      </p>
      <div className="callout">
        <strong>Check on site</strong>
        <p>{s.question}</p>
      </div>
      <h3>Opportunity factors</h3>
      <p>
        We add all five contributions, then round to the nearest point. The weights are demo defaults.
      </p>
      <dl className="why">
        {s.factors.map((f) => (
          <div key={f.label}>
            <dt>
              {f.label} · {decimal(f.points)} / {f.max}
            </dt>
            <dd>{f.description}</dd>
          </div>
        ))}
      </dl>
      <h3>Annual energy estimate</h3>
      <p>
        {s.footprintArea} m² mapped footprint × {s.usablePct}% usable share × {model.density} kWp/m²
        gives {capacity(s)} after applying the {model.capacityLimit} kWp limit.
      </p>
      <p>
        Capacity × {number(s.specificYield)} kWh/kWp sample annual yield × {100 - s.shadePct}% remaining
        after shade × {Math.round(s.systemFactor * 100)}% system efficiency gives about{' '}
        <strong>{generation(s)} per year</strong>. We use unrounded inputs and round output to 10 kWh.
      </p>
      <p className="subtle">
        Footprint from {data.source}. The estimate assumes a flat roof. Structural capacity, ownership
        and electrical suitability remain unverified.
      </p>
    </Dialog>
  )
}

export function Sources({ onClose }: Close) {
  const date = new Date(data.sourceDate + 'T00:00:00Z').toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
  return (
    <Dialog title="Data & assumptions" onClose={onClose}>
      <h3>Porur, Chennai</h3>
      <p>
        The study includes {studyBuildings.length} footprints that touch the boundary near Arcot Road,
        including {data.candidates.length} ranked sites. Footprints and streets are from{' '}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          {data.source}
        </a>{' '}
        under ODbL 1.0, downloaded {date}. Buildings missing from OpenStreetMap may be absent.
      </p>
      <h3>What’s illustrative</h3>
      <p>
        Building heights, facades, roof details and shadows are illustrative. The animation follows an
        approximate equinox sun path at Porur’s latitude. Viewing a different time leaves estimates and
        scores unchanged.
      </p>
      <p>
        Solar yield, roof availability, shade losses, layout and access are sample assumptions. They
        give all estimates low confidence. A high opportunity score can still have low confidence.
      </p>
      <h3>Screening thresholds</h3>
      <p>
        High starts at {model.thresholds.high} points. Medium starts at {model.thresholds.medium}. Lower
        scores need review. These configurable thresholds and weights apply only to the demo.
      </p>
      <p>
        Select a site and open Assumptions &amp; limits to see its calculation. Survey each roof to
        verify structure, shade, ownership and electrical connections.
      </p>
    </Dialog>
  )
}

export function Guide({ onClose }: Close) {
  return (
    <Dialog title="Explore Porur rooftops" onClose={onClose}>
      <h3>Choose a building</h3>
      <p>
        Select any building in the study area to inspect its footprint. Open the mapped building count
        to find a roof by name or ID. Select a ranked site to see its solar estimates.
      </p>
      <h3>Move around</h3>
      <p>
        Drag to orbit in 3D. Right-drag or use two fingers to pan. Scroll or pinch to zoom. In 2D, drag
        to pan. Reset view brings all roofs back.
      </p>
      <p>
        With the map focused, the arrow keys rotate the 3D view or pan the 2D map. Hold Shift with the
        arrows to pan in 3D.
      </p>
      <h3>Test an assumption</h3>
      <p>
        Play the sun animation or choose a time to explore illustrative shadows. In Scenario, change
        roof availability or shade loss to see how a site moves in the ranking.
      </p>
      <h3>Plan a visit</h3>
      <p>
        Compare two roofs or bookmark promising sites. Open Survey shortlist for the priority order,
        verification questions and CSV export.
      </p>
    </Dialog>
  )
}
