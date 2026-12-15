import { useState } from 'react'
import { Building2, ChevronRight, ExternalLink, Maximize, X } from 'lucide-react'
import { footprintArea, studyBuildings, type StudyBuilding } from './study'
import { Dialog, IconButton, number } from './ui'

export function BuildingDirectory({
  selected,
  select,
  onClose,
}: {
  selected: string
  select: (id: string) => void
  onClose: () => void
}) {
  const [query, setQuery] = useState('')
  const needle = query.trim().toLowerCase()
  const matches = studyBuildings.filter(
    (building) =>
      building.id.toLowerCase().includes(needle) ||
      String(building.osmWay).includes(needle) ||
      building.name?.toLowerCase().includes(needle),
  )
  return (
    <Dialog title="Buildings in the study area" onClose={onClose}>
      <p>
        {studyBuildings.length} mapped footprints, including the ranked solar sites. Select a building
        to locate it on the map.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (matches.length) select(matches[0].id)
        }}
      >
        <label htmlFor="footprint-search">Building name, ID or OpenStreetMap number</label>
        <input
          id="footprint-search"
          type="search"
          className="site-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoFocus
        />
      </form>
      <ul className="building-directory">
        {matches.map((building) => (
          <li key={building.id}>
            <button
              type="button"
              aria-current={selected === building.id ? 'true' : undefined}
              onClick={() => select(building.id)}
            >
              <Building2 size={17} />
              <strong>{building.id}</strong>
              <span>
                {building.name
                  ? building.name
                  : building.id.startsWith('POR-')
                    ? 'Ranked site'
                    : 'Mapped footprint'}
              </span>
              <ChevronRight size={16} />
            </button>
          </li>
        ))}
      </ul>
      {!matches.length && <p role="status">No buildings match that ID.</p>}
    </Dialog>
  )
}

export function MappedBuildingDetail({
  building,
  onClose,
}: {
  building: StudyBuilding
  onClose: () => void
}) {
  return (
    <aside className="panel detail mapped-detail" aria-label="Site details">
      <header className="detail-head">
        <div className="row">
          <h2>{building.id}</h2>
          <IconButton label="Close site details" onClick={onClose}>
            <X />
          </IconButton>
        </div>
        <p className="mapped-label">
          <Building2 size={15} /> Mapped footprint
        </p>
      </header>
      <div className="detail-body">
        <dl className="metrics">
          <div>
            <dt>
              <Maximize /> Footprint area
            </dt>
            <dd>{number(footprintArea(building.polygon))} m²</dd>
          </div>
          <div>
            <dt>
              <Building2 /> Model height
            </dt>
            <dd>{building.height} m</dd>
          </div>
        </dl>
        {building.name && (
          <p className="mapped-note">
            <strong>{building.name}</strong>
          </p>
        )}
        <p className="mapped-note">
          Footprint from OpenStreetMap. Model height and architectural details are illustrative. This
          roof has no solar assessment.
        </p>
        <a
          className="mapped-source"
          href={`https://www.openstreetmap.org/way/${building.osmWay}`}
          target="_blank"
          rel="noreferrer"
        >
          View on OpenStreetMap <ExternalLink size={14} />
        </a>
      </div>
    </aside>
  )
}
