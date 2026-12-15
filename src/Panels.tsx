import { useLayoutEffect, useRef, useState } from 'react'
import {
  Bookmark,
  BookmarkCheck,
  Check,
  ChevronRight,
  CircleHelp,
  GitCompareArrows,
  Info,
  Maximize,
  PanelLeftClose,
  RotateCcw,
  Search,
  SlidersHorizontal,
  SolarPanel,
  X,
  Zap,
} from 'lucide-react'
import { baseline, type Scenario, type Site, type Tier } from './analysis'
import {
  area,
  capacity,
  decimal,
  generation,
  IconButton,
  Legend,
  Score,
  tierClass,
  tierLabel,
  tiers,
} from './ui'

type ListProps = {
  sites: Site[]
  selected: string
  saved: string[]
  filter: Tier | 'All'
  onFilter: (tier: Tier | 'All') => void
  onClose: () => void
  select: (id: string) => void
  toggle: (id: string) => void
  onHover: (id: string | null) => void
}
export function Ranking({
  sites,
  selected,
  saved,
  filter,
  onFilter,
  onClose,
  select,
  toggle,
  onHover,
}: ListProps) {
  const [filtering, setFiltering] = useState(false)
  const [search, setSearch] = useState<string | null>(null)
  const list = useRef<HTMLOListElement>(null)
  const needle = search?.trim().toLowerCase() || ''
  const shown = sites.filter(
    (s) =>
      (filter === 'All' || s.tier === filter) &&
      (s.id.toLowerCase().includes(needle) || s.reason.toLowerCase().includes(needle)),
  )
  const rank = sites.find((s) => s.id === selected)?.rank
  useLayoutEffect(() => {
    setSearch(null)
  }, [selected])
  useLayoutEffect(() => {
    const el = list.current!
    const item = el.querySelector<HTMLElement>('.chosen')
    if (item && !needle) item.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    else el.scrollTop = 0
  }, [selected, rank, filter, search])
  return (
    <aside className="panel ranking" aria-label="Building ranking">
      <div className="rank-head">
        <div className="row">
          <h2>Site ranking</h2>
          <div className="actions">
            <IconButton
              label="Search buildings"
              aria-expanded={search !== null}
              onClick={() => {
                setSearch(search === null ? '' : null)
                setFiltering(false)
              }}
            >
              <Search />
            </IconButton>
            <IconButton
              label="Filter by opportunity"
              aria-expanded={filtering}
              className={filter !== 'All' ? 'active' : ''}
              onClick={() => {
                setFiltering(!filtering)
                setSearch(null)
              }}
            >
              <SlidersHorizontal />
            </IconButton>
            <IconButton label="Close ranking" onClick={onClose}>
              <PanelLeftClose />
            </IconButton>
          </div>
        </div>
        <p>
          {filter === 'All' ? (
            <>
              {sites.length} buildings <b>·</b> {sites.filter((s) => s.tier === 'High').length} high
              opportunity
            </>
          ) : (
            <button className="filter-tag" onClick={() => onFilter('All')}>
              {shown.length} {tierLabel(filter).toLowerCase()} <X size={14} />
            </button>
          )}
        </p>
        {search !== null && (
          <input
            className="site-search"
            type="search"
            placeholder="Find a site or roof feature"
            aria-label="Find a site or roof feature"
            autoFocus
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation()
                setSearch(null)
              } else if (e.key === 'Enter' && shown.length) select(shown[0].id)
            }}
          />
        )}
        {filtering && (
          <div
            className="filter-menu"
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation()
                setFiltering(false)
              }
            }}
          >
            {(['All', ...tiers] as const).map((t) => (
              <button
                key={t}
                onClick={() => {
                  onFilter(t)
                  setFiltering(false)
                }}
              >
                {t === 'All' ? 'All opportunities' : tierLabel(t)}
                {t === filter && <Check size={16} />}
              </button>
            ))}
          </div>
        )}
      </div>
      <ol className="rank-list" ref={list}>
        {shown.map((s) => {
          const marked = saved.includes(s.id)
          return (
            <li
              key={s.id}
              className={'rank-item ' + (s.id === selected ? 'chosen' : '')}
              onMouseEnter={() => onHover(s.id)}
              onMouseLeave={() => onHover(null)}
            >
              <button
                className="rank-main"
                aria-pressed={s.id === selected}
                onClick={() => select(s.id)}
                title={s.id + ' · ' + tierLabel(s.tier) + ' · ' + s.confidence + ' confidence'}
              >
                <span className="rank-num">{s.rank}</span>
                <span className="rank-name">
                  <strong>
                    {s.id}
                    {s.modified && <i className="changed" title="Scenario estimate" />}
                  </strong>
                  <span>{s.reason}</span>
                </span>
                <Score site={s} />
                <span className="sr-only">
                  {tierLabel(s.tier)}, {s.confidence} confidence
                </span>
              </button>
              <IconButton
                className={'save-icon ' + (marked ? 'marked' : '')}
                label={
                  (marked ? 'Remove ' : 'Add ') + s.id + (marked ? ' from shortlist' : ' to shortlist')
                }
                onClick={() => toggle(s.id)}
              >
                <Bookmark fill={marked ? 'currentColor' : 'none'} />
              </IconButton>
            </li>
          )
        })}
        {!shown.length && (
          <li className="empty">
            No matching sites.{' '}
            <button
              onClick={() => {
                onFilter('All')
                setSearch(null)
              }}
            >
              Show all
            </button>
          </li>
        )}
      </ol>
      <div className="rank-footer">
        <Legend />
      </div>
    </aside>
  )
}

function Gauge({ site }: { site: Site }) {
  return (
    <div className="gauge" role="img" aria-label={'Opportunity score ' + site.score + ' out of 100'}>
      <svg viewBox="0 0 76 76">
        <circle cx="38" cy="38" r="34" stroke="#e9eeec" />
        <circle
          cx="38"
          cy="38"
          r="34"
          stroke="var(--tier)"
          pathLength="100"
          strokeDasharray={site.score + ' 100'}
          transform="rotate(-90 38 38)"
          strokeLinecap="round"
        />
      </svg>
      <strong>{site.score}</strong>
      <span>/ 100</span>
    </div>
  )
}

function Metrics({ site }: { site: Site }) {
  return (
    <dl className="metrics">
      <div>
        <dt>
          <Maximize />
          Usable roof
        </dt>
        <dd>{area(site)}</dd>
      </div>
      <div>
        <dt>
          <SolarPanel />
          System capacity
        </dt>
        <dd>{capacity(site)}</dd>
      </div>
      <div>
        <dt>
          <Zap />
          Annual energy
        </dt>
        <dd>{generation(site)}</dd>
      </div>
    </dl>
  )
}

type DetailProps = {
  site: Site
  saved: boolean
  toggle: () => void
  onClose: () => void
  compare: () => void
  explain: () => void
  change: (values: Partial<Scenario> | null) => void
}
export function Detail({ site: s, saved, toggle, onClose, compare, explain, change }: DetailProps) {
  const [scenario, setScenario] = useState(false)
  const base = baseline.find((b) => b.id === s.id)!
  const fields = [
    { label: 'Usable roof area', key: 'usablePct', value: s.usablePct, min: 0 },
    { label: 'Shade loss', key: 'shadePct', value: s.shadePct, min: 0 },
    {
      label: 'System efficiency',
      key: 'systemFactor',
      value: Math.round(s.systemFactor * 100),
      min: 50,
    },
  ] as const
  return (
    <aside className={'panel detail ' + tierClass(s.tier)} aria-label="Site details">
      <header className="detail-head">
        <div className="row">
          <h2>{s.id}</h2>
          <IconButton label="Close site details" onClick={onClose}>
            <X />
          </IconButton>
        </div>
        <div className="detail-summary">
          <Gauge site={s} />
          <div className="rating">
            <span className="tier-label">
              <i className="dot" />
              {tierLabel(s.tier)}
            </span>
            <button onClick={explain} title={s.confidenceReason}>
              {s.confidence} confidence <Info size={14} />
            </button>
          </div>
        </div>
      </header>
      <div className="tabs">
        <button aria-pressed={!scenario} onClick={() => setScenario(false)}>
          Overview
        </button>
        <button aria-pressed={scenario} onClick={() => setScenario(true)}>
          Scenario{s.modified && <i className="changed" />}
        </button>
      </div>
      <div className="detail-body" key={String(scenario)}>
        {s.modified && (
          <div className="scenario-flag row">
            <span>Scenario estimate</span>
            <button onClick={() => change(null)}>
              <RotateCcw size={13} /> Reset
            </button>
          </div>
        )}
        <Metrics site={s} />
        {!scenario ? (
          <>
            <div className="breakdown">
              <div className="row">
                <h3>Score breakdown</h3>
                <IconButton label="Why this score?" onClick={explain}>
                  <CircleHelp />
                </IconButton>
              </div>
              {s.factors.map((f) => (
                <button className="factor" key={f.label} title={f.description} onClick={explain}>
                  <span>{f.label}</span>
                  <span className="track">
                    <i style={{ width: (f.points / f.max) * 100 + '%' }} />
                  </span>
                  <span className="points">
                    <strong>{decimal(f.points)}</strong>/{f.max}
                  </span>
                </button>
              ))}
            </div>
            <button className="more-link row" onClick={explain}>
              Assumptions &amp; limits <ChevronRight size={16} />
            </button>
          </>
        ) : (
          <div className="scenario-settings">
            <div className="row">
              <h3>Adjust assumptions</h3>
              <span>
                Rank {s.rank} of {baseline.length}
              </span>
            </div>
            {fields.map(({ label, key, value, min }) => (
              <label key={key}>
                <span className="row">
                  {label}
                  <strong>{value}%</strong>
                </span>
                <input
                  aria-label={label}
                  type="range"
                  min={min}
                  max="100"
                  step="1"
                  value={value}
                  aria-valuetext={value + ' percent'}
                  onChange={(e) =>
                    change({ [key]: Number(e.target.value) / (key === 'systemFactor' ? 100 : 1) })
                  }
                />
              </label>
            ))}
            <p aria-live="polite">
              {!s.modified ? (
                'Adjust this roof to see how it ranks. System efficiency affects energy only.'
              ) : (
                <>
                  Baseline score {base.score}, rank {base.rank}.{' '}
                  {s.usablePct !== base.usablePct &&
                    'Usable area changed from ' + base.usablePct + '%. '}
                  {s.shadePct !== base.shadePct && 'Shade loss changed from ' + base.shadePct + '%. '}
                  {s.systemFactor !== base.systemFactor && 'Efficiency affects energy only. '}
                </>
              )}
            </p>
          </div>
        )}
      </div>
      <div className="detail-actions">
        <button className={'primary ' + (saved ? 'saved' : '')} onClick={toggle}>
          {saved ? <BookmarkCheck /> : <Bookmark />}
          {saved ? 'Remove from shortlist' : 'Add to shortlist'}
        </button>
        <button className="secondary" onClick={compare}>
          <GitCompareArrows />
          Compare
        </button>
      </div>
    </aside>
  )
}
