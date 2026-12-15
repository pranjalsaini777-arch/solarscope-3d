import { useEffect, useMemo, useState } from 'react'
import { Bookmark, CircleHelp, Database, ListOrdered, MapPin, PanelRightOpen } from 'lucide-react'
import { baseline, rankSites, type Scenarios, type Tier } from './analysis'
import type { SceneProps } from './scene/types'
import { Compare, Explanation, Guide, Shortlist, Sources } from './Reports'
import { Detail, Ranking } from './Panels'
import { BuildingDirectory, MappedBuildingDetail } from './BuildingDirectory'
import { mappedBuildings } from './study'
import { Legend } from './ui'
import MapWorkspace from './MapWorkspace'
import data from './data/porur.json'

type Modal = 'sources' | 'guide' | 'shortlist' | 'explain' | 'compare' | 'buildings' | null
const narrow = () => matchMedia('(max-width: 1000px)').matches
const storageKey = 'solarscope:shortlist'
function readSaved(): string[] {
  try {
    const list = JSON.parse(sessionStorage.getItem(storageKey) || '[]')
    return baseline.filter((s) => Array.isArray(list) && list.includes(s.id)).map((s) => s.id)
  } catch {
    return []
  }
}

export default function App() {
  const [scenarios, setScenarios] = useState<Scenarios>({})
  const sites = useMemo(() => rankSites(scenarios), [scenarios])
  const [selected, setSelected] = useState(baseline[0].id)
  const site = sites.find((s) => s.id === selected)
  const building = site ? undefined : mappedBuildings.find((b) => b.id === selected)
  const [saved, setSaved] = useState(readSaved)
  const [filter, onFilter] = useState<Tier | 'All'>('All')
  const [hover, onHover] = useState<string | null>(null)
  const [modal, open] = useState<Modal>(null)
  const [ranking, setRanking] = useState(() => !narrow())
  const [detail, setDetail] = useState(() => !narrow())
  const [mobile, setMobile] = useState(narrow)
  const [command, send] = useState<SceneProps['command']>(null)
  function issue(type: NonNullable<SceneProps['command']>['type']) {
    send((last) => ({ type, serial: (last?.serial ?? 0) + 1 }))
  }
  useEffect(() => {
    const media = matchMedia('(max-width: 1000px)')
    function resized() {
      setMobile(media.matches)
      setRanking(!media.matches)
      setDetail(!media.matches)
    }
    media.addEventListener('change', resized)
    return () => media.removeEventListener('change', resized)
  }, [])
  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(saved))
    } catch {
      /* In-memory list remains usable. */
    }
  }, [saved])
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape' && !modal && narrow()) {
        setDetail(false)
        setRanking(false)
      }
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [modal])
  useEffect(() => {
    if (mobile && (ranking || detail)) {
      document.querySelector<HTMLButtonElement>('.panel .icon-button')?.focus({ preventScroll: true })
    }
  }, [mobile, ranking, detail])
  function toggle(id: string) {
    setSaved((prev) => (prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id]))
  }
  function select(id: string) {
    setSelected(id)
    setDetail(true)
    onHover(null)
    if (narrow()) setRanking(false)
    if (filter !== 'All' && sites.find((s) => s.id === id)?.tier !== filter) onFilter('All')
    open(null)
    issue('focus')
  }
  const close = () => open(null)
  return (
    <>
      <a className="skip" href="#workspace">
        Skip to rooftop map
      </a>
      <header className="nav">
        <div className="brand">
          <img src="./sun.svg" width="34" height="34" alt="" />
          SolarScope <span>3D</span>
        </div>
        <h1>
          <MapPin />
          <span>
            Porur<span className="city">, Chennai</span>
          </span>
          <span className="sr-only"> Rooftop Solar Screen</span>
        </h1>
        <nav>
          <button title="Guide" aria-label="Guide" onClick={() => open('guide')}>
            <CircleHelp />
            <span>Guide</span>
          </button>
          <button title="Data sources" aria-label="Data sources" onClick={() => open('sources')}>
            <Database />
            <span>Data sources</span>
          </button>
          <button
            className="shortlist"
            onClick={() => open('shortlist')}
            aria-label={'Survey shortlist, ' + saved.length + ' saved'}
          >
            <Bookmark />
            <span>Survey shortlist</span>
            <b>{saved.length}</b>
          </button>
        </nav>
      </header>
      <main
        id="workspace"
        tabIndex={-1}
        className={(ranking ? 'has-ranking ' : '') + (detail ? 'has-detail' : '')}
      >
        <div className="map-layer" inert={mobile && (ranking || detail)}>
          <MapWorkspace
            {...{ sites, selected, select, hover, onHover, command, issue }}
            openDirectory={() => open('buildings')}
          />
          {!ranking && (
            <button
              className="open-rank floating"
              onClick={() => {
                setRanking(true)
                if (narrow()) setDetail(false)
              }}
              aria-label="Open site ranking"
            >
              <ListOrdered />
              <span>Ranking</span>
            </button>
          )}
          {!detail && (
            <button
              className="open-detail floating"
              onClick={() => {
                setDetail(true)
                if (narrow()) setRanking(false)
              }}
              aria-label="Open site details"
            >
              <PanelRightOpen />
              <span>{selected}</span>
            </button>
          )}
          {!ranking && (
            <div className="map-legend floating">
              <Legend />
            </div>
          )}
        </div>
        {(ranking || detail) && (
          <div
            className="backdrop"
            onClick={() => {
              setRanking(false)
              setDetail(false)
            }}
          />
        )}
        {ranking && (
          <Ranking
            {...{ sites, selected, filter, onFilter, select, toggle, saved, onHover }}
            onClose={() => {
              setRanking(false)
              onHover(null)
            }}
          />
        )}
        {detail && site && (
          <Detail
            key={selected}
            site={site}
            saved={saved.includes(selected)}
            toggle={() => toggle(selected)}
            onClose={() => setDetail(false)}
            explain={() => open('explain')}
            compare={() => open('compare')}
            change={(values) =>
              setScenarios((prev) => ({
                ...prev,
                [selected]: values ? { ...prev[selected], ...values } : {},
              }))
            }
          />
        )}
        {detail && building && (
          <MappedBuildingDetail key={selected} building={building} onClose={() => setDetail(false)} />
        )}
      </main>
      <footer>
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          {data.source}
        </a>
        <span>
          Preliminary estimates.{' '}
          <span className="long-disclaimer">
            Confirm roof, shade, electrical, ownership and structural details on site.{' '}
          </span>
        </span>
        <button onClick={() => open('sources')}>Illustrative heights &amp; shadows</button>
      </footer>
      {modal === 'sources' && <Sources onClose={close} />}
      {modal === 'guide' && <Guide onClose={close} />}
      {modal === 'compare' && site && <Compare sites={sites} site={site} onClose={close} />}
      {modal === 'explain' && site && <Explanation site={site} onClose={close} />}
      {modal === 'buildings' && (
        <BuildingDirectory selected={selected} select={select} onClose={close} />
      )}
      {modal === 'shortlist' && (
        <Shortlist
          sites={sites.filter((s) => saved.includes(s.id))}
          remove={toggle}
          select={select}
          onClose={close}
        />
      )}
    </>
  )
}
