export interface SceneProps {
  colors: Record<string, string>
  selected: string
  hour: number // decimal hours from 6 to 18
  panels: boolean
  usable?: Record<string, number> // usable area in square metres
  // CSS px offsets inside the scene container to reserve space for overlays
  inset: { left: number; right: number; top: number; bottom: number }
  command: { type: 'reset' | 'zoomIn' | 'zoomOut' | 'focus' | 'north'; serial: number } | null
  onSelect: (id: string) => void
  onHover: (id: string | null) => void
  // CSS px relative to scene container. bearing = clockwise CSS degrees for north arrow.
  onProject: (points: Record<string, { x: number; y: number }>, bearing: number) => void
  onUnavailable: () => void
}
