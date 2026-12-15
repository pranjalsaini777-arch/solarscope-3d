import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import {
  Box,
  Building2,
  LocateFixed,
  Map,
  Minus,
  Pause,
  Play,
  Plus,
  SolarPanel,
  Sun,
  Sunrise,
  Sunset,
} from 'lucide-react'
import Scene3D from './scene/Scene3D'
import Map2D from './scene/Map2D'
import type { SceneProps } from './scene/types'
import type { Site } from './analysis'
import { area, IconButton, tierClass, tierColor, tierLabel } from './ui'
import { studyBuildings } from './study'

type Command = NonNullable<SceneProps['command']>
type Props = {
  sites: Site[]
  selected: string
  select: (id: string) => void
  hover: string | null
  onHover: (id: string | null) => void
  command: Command | null
  issue: (type: Command['type']) => void
  openDirectory: () => void
}

function localTime(hour: number) {
  const minutes = Math.round(hour * 60)
  return (
    (Math.floor(minutes / 60) % 12 || 12) +
    ':' +
    String(minutes % 60).padStart(2, '0') +
    (minutes >= 720 ? ' PM' : ' AM')
  )
}

function Timeline({ hour, setHour }: { hour: number; setHour: (n: number) => void }) {
  const [playing, play] = useState(false)
  const current = useRef(hour)
  const direction = useRef(1)
  current.current = hour
  useEffect(() => {
    if (!playing) return
    let previous = performance.now()
    let frame = 0
    const animate = (now: number) => {
      const elapsed = now - previous
      if (elapsed >= 32) {
        previous = now
        const next = current.current + (direction.current * Math.min(elapsed, 100) * 12) / 19000
        if (next >= 18 || next <= 6) direction.current *= -1
        setHour(Math.min(18, Math.max(6, next)))
      }
      frame = requestAnimationFrame(animate)
    }
    frame = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(frame)
  }, [playing, setHour])
  function scrub(time: number) {
    play(false)
    direction.current = time === 18 ? -1 : 1
    setHour(time)
  }
  return (
    <section className="timeline floating" aria-label="Sun simulation">
      <label htmlFor="sun-time" className="time-label">
        <Sun size={21} fill="#ffb91b" color="#ec9900" />
        <strong>{localTime(hour)}</strong> <span>IST</span>
      </label>
      <IconButton
        className="play"
        label={playing ? 'Pause sun animation' : 'Play sun animation'}
        onClick={() => play(!playing)}
      >
        {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
      </IconButton>
      <div className="slider">
        <div className="scrub">
          <Sunrise size={18} />
          <input
            id="sun-time"
            type="range"
            min="360"
            max="1080"
            step="1"
            value={Math.round(hour * 60)}
            aria-label="Sun time"
            aria-valuetext={localTime(hour) + ' IST'}
            style={{ '--position': ((hour - 6) / 12) * 100 + '%' } as CSSProperties}
            onChange={(e) => scrub(Number(e.target.value) / 60)}
          />
          <Sunset size={18} />
        </div>
        <div className="presets">
          {[6, 9, 12, 15, 18].map((t, i) => (
            <button
              key={t}
              title={['Sunrise', 'Morning', 'Noon', 'Afternoon', 'Sunset'][i]}
              onClick={() => scrub(t)}
            >
              {['6 AM', '9 AM', '12 PM', '3 PM', '6 PM'][i]}
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}

export default function MapWorkspace({
  sites,
  selected,
  select,
  hover,
  onHover,
  command,
  issue,
  openDirectory,
}: Props) {
  const [three, setThree] = useState(true)
  const [fallback, setFallback] = useState(false)
  const [panels, showPanels] = useState(true)
  const [hour, setHour] = useState(10.5)
  const safe = useRef<HTMLDivElement>(null)
  const [inset, setInset] = useState<SceneProps['inset'] | null>(null)
  const markers = useRef<HTMLDivElement>(null)
  const needle = useRef<SVGSVGElement>(null)
  const lastProject = useRef<Parameters<SceneProps['onProject']>>([{}, 0])
  const project = useCallback<SceneProps['onProject']>((points, bearing) => {
    lastProject.current = [points, bearing]
    if (needle.current) needle.current.style.transform = 'rotate(' + bearing + 'deg)'
    if (!markers.current) return
    const elements = [...markers.current.children] as HTMLElement[]
    const visible = safe.current!
    const left = visible.offsetLeft - 24
    const right = visible.offsetLeft + visible.offsetWidth + 32
    const bottom = visible.offsetTop + visible.offsetHeight + 48
    const roofs = elements.map((el) => points[el.dataset.id!]).filter(Boolean)
    const compact = markers.current.clientWidth < 681
    const placed: { x: number; y: number; half: number }[] = []
    elements.sort((a, b) => Number(b.matches('.selected')) - Number(a.matches('.selected')))
    for (const el of elements) {
      const p = points[el.dataset.id!]
      if (!p) {
        el.hidden = true
        continue
      }
      el.style.transform = 'translate3d(' + Math.round(p.x) + 'px,' + Math.round(p.y) + 'px,0)'
      // Hidden roof markers must not pull the workspace offscreen on Tab.
      const button = el.firstElementChild as HTMLButtonElement
      button.tabIndex = p.x < left || p.x > right || p.y < 72 || p.y > bottom ? -1 : 0
      const tip = el.querySelector<HTMLElement>('.map-tip')
      if (tip) {
        tip.style.left = Math.max(left + 105 - p.x, Math.min(0, right - p.x - 105)) + 'px'
        tip.style.bottom = p.y < 185 ? '-68px' : ''
      }
      const selected = el.classList.contains('selected')
      const half = el.classList.contains('mapped') ? 76 : selected ? 57 : 23
      const y = p.y - (compact ? 27 : 34) - (selected ? 12 : 0)
      // Try nearby label positions before hiding a crowded score. The arrow
      // stays anchored to the actual roof even when its label moves sideways.
      const offsets = compact
        ? [[0, 0]]
        : [
            [0, 0],
            [-10, 0],
            [10, 0],
            [0, 12],
            [0, -13],
          ]
      const position = selected
        ? [0, 0]
        : (offsets.find(
            ([dx, dy]) =>
              !placed.some(
                (q) => Math.abs(p.x + dx - q.x) < half + q.half + 4 && Math.abs(y + dy - q.y) < 37,
              ) &&
              !roofs.some(
                (q) => p !== q && Math.abs(p.x + dx - q.x) < half + 4 && Math.abs(y + dy - q.y) < 21,
              ),
          ) ?? (el.matches('.hovered') ? [0, 0] : undefined))
      el.hidden = !position
      if (position) {
        const [dx, dy] = position
        button.style.setProperty('--shift', dx + 'px')
        button.style.translate = dx + 'px ' + dy + 'px'
        placed.push({ x: p.x + dx, y: y + dy, half })
      }
    }
  }, [])
  useLayoutEffect(() => {
    project(...lastProject.current)
  }, [sites, selected, hover, project])
  useLayoutEffect(() => {
    const el = safe.current!
    function measure() {
      const root = el.parentElement!.getBoundingClientRect(),
        r = el.getBoundingClientRect()
      setInset({
        left: r.left - root.left,
        right: root.right - r.right,
        top: r.top - root.top,
        bottom: root.bottom - r.bottom,
      })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    observer.observe(el.parentElement!)
    return () => observer.disconnect()
  }, [])
  const colors = useMemo(() => Object.fromEntries(sites.map((s) => [s.id, tierColor[s.tier]])), [sites])
  const usable = useMemo(() => Object.fromEntries(sites.map((s) => [s.id, s.usableArea])), [sites])
  const View = three ? Scene3D : Map2D
  return (
    <>
      <div className={'fit-bounds ' + (three ? '' : 'map-fit')} ref={safe} />
      {inset && (
        <View
          {...{ colors, usable, selected, hour, panels, inset, command, onHover }}
          onSelect={select}
          onProject={project}
          onUnavailable={() => {
            setThree(false)
            setFallback(true)
          }}
        />
      )}
      <div className="markers" ref={markers}>
        {sites.map((s) => (
          <div
            key={s.id}
            className={
              'anchor ' +
              tierClass(s.tier) +
              (selected === s.id ? ' selected' : '') +
              (hover === s.id ? ' hovered' : '')
            }
            data-id={s.id}
          >
            <button
              aria-label={'Select ' + s.id + ', ' + tierLabel(s.tier) + ', score ' + s.score}
              aria-pressed={selected === s.id}
              onClick={() => select(s.id)}
              onPointerEnter={(e) => {
                if (e.pointerType !== 'touch') onHover(s.id)
              }}
              onPointerLeave={() => onHover(null)}
              onFocus={() => onHover(s.id)}
              onBlur={() => onHover(null)}
            >
              {s.id === selected && <span>{s.id}</span>}
              <i className="dot" />
              {s.score}
            </button>
            {hover === s.id && (
              <div className="map-tip">
                <strong>
                  {s.id} · {tierLabel(s.tier)}
                </strong>
                <span>
                  {area(s)} usable roof · {s.confidence} confidence
                </span>
              </div>
            )}
          </div>
        ))}
        {selected.startsWith('MAP-') && (
          <div key={selected} className="anchor mapped selected" data-id={selected} hidden>
            <button
              aria-label={'Select ' + selected + ', mapped footprint'}
              aria-pressed="true"
              onClick={() => select(selected)}
            >
              <Building2 size={13} />
              {selected}
            </button>
          </div>
        )}
      </div>
      <div className="map-ui">
        <div className="view-switch floating">
          <button aria-pressed={!three} onClick={() => setThree(false)}>
            <Map />
            2D Map
          </button>
          <button
            aria-pressed={three}
            onClick={() => {
              setFallback(false)
              setThree(true)
            }}
          >
            <Box />
            3D View
          </button>
        </div>
        <button
          className="footprint-count floating"
          onClick={openDirectory}
          aria-label={`Browse all ${studyBuildings.length} mapped buildings`}
        >
          <Building2 size={15} /> {studyBuildings.length} mapped buildings
        </button>
        <div className="map-tools">
          {three && (
            <IconButton label="Face north" className="compass floating" onClick={() => issue('north')}>
              <svg ref={needle} viewBox="0 0 30 30" width="30" height="30">
                <path d="M15 1 21 15H9Z" fill="#e56042" />
                <path d="M15 29 21 15H9Z" fill="#343d42" />
              </svg>
            </IconButton>
          )}
          <div className="floating zoom">
            <IconButton label="Zoom in" onClick={() => issue('zoomIn')}>
              <Plus />
            </IconButton>
            <IconButton label="Zoom out" onClick={() => issue('zoomOut')}>
              <Minus />
            </IconButton>
            <IconButton label="Reset view" onClick={() => issue('reset')}>
              <LocateFixed />
            </IconButton>
          </div>
          {three && (
            <IconButton
              className="floating panel-toggle"
              aria-pressed={panels}
              label={panels ? 'Hide suggested panels' : 'Show suggested panels'}
              onClick={() => showPanels(!panels)}
            >
              <SolarPanel />
            </IconButton>
          )}
        </div>
        {fallback && (
          <p className="fallback floating" role="status">
            3D unavailable. Showing the 2D map.
          </p>
        )}
        {three && <Timeline hour={hour} setHour={setHour} />}
      </div>
    </>
  )
}
