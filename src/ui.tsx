import { useEffect, useRef, type ComponentProps, type ReactNode } from 'react'
import { X } from 'lucide-react'
import type { Tier, Site } from './analysis'

export const tiers: Tier[] = ['High', 'Medium', 'Needs review']
export const tierColor = { High: '#23bf83', Medium: '#ffbc37', 'Needs review': '#f47d60' }
export const tierClass = (tier: Tier) => ['high', 'medium', 'review'][tiers.indexOf(tier)]
export const tierLabel = (tier: Tier) => (tier === 'Needs review' ? tier : tier + ' opportunity')
export const number = (value: number) => Math.round(value).toLocaleString('en-US')
export const decimal = (value: number) => Number(value.toFixed(1)).toString()
export const area = (site: Site) => number(site.usableArea) + ' m²'
export const capacity = (site: Site) => decimal(site.capacity) + ' kWp'
export const generation = (site: Site) => number(site.annualKWh) + ' kWh'

export function IconButton({
  label,
  className = '',
  ...props
}: ComponentProps<'button'> & { label: string }) {
  return (
    <button
      type="button"
      className={'icon-button ' + className}
      aria-label={label}
      title={label}
      {...props}
    />
  )
}

export function Dialog({
  title,
  onClose,
  children,
  wide = false,
}: {
  title: string
  onClose: () => void
  children: ReactNode
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      className={wide ? 'wide' : ''}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="modal-wrap">
        <div className="modal-head row">
          <h2 id="dialog-title">{title}</h2>
          <IconButton label="Close dialog" onClick={onClose}>
            <X />
          </IconButton>
        </div>
        <div className="modal-content">{children}</div>
      </div>
    </dialog>
  )
}

export function Score({ site }: { site: Site }) {
  return (
    <span className={'score ' + tierClass(site.tier)} title={tierLabel(site.tier)}>
      {site.score}
    </span>
  )
}

export function Legend() {
  return (
    <div className="legend" aria-label="Opportunity tiers">
      {tiers.map((t) => (
        <span className={tierClass(t)} key={t}>
          <i className="dot" />
          {t}
        </span>
      ))}
    </div>
  )
}
