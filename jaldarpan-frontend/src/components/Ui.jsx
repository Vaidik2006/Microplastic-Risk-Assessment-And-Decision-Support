import { AlertTriangle, Download, Info, RefreshCw, WifiOff } from 'lucide-react'
import { apiErrorMessage, originCategory } from '../utils/format.js'

export function Card({ title, subtitle, action, children, className = '' }) {
  return (
    <section className={`jd-card ${className}`}>
      {(title || subtitle || action) && (
        <div className="jd-cardhead">
          <div>
            {title && <h2>{title}</h2>}
            {subtitle && <p className="jd-sub">{subtitle}</p>}
          </div>
          {action && <div className="jd-card-action">{action}</div>}
        </div>
      )}
      {children}
    </section>
  )
}

export function KpiCard({ label, value, unit, icon: Icon }) {
  return (
    <div className="jd-card jd-kpi">
      <div className="jd-klabel">{label}</div>
      {Icon && (
        <div className="jd-kicon" aria-hidden="true">
          <Icon size={16} />
        </div>
      )}
      <div className="jd-knum">{value}</div>
      {unit && <div className="jd-kunit">{unit}</div>}
    </div>
  )
}

export function Badge({ children, tone = 'neutral', title, className = '' }) {
  return (
    <span className={`jd-tag jd-tag-${tone} ${className}`} title={title}>
      {children}
    </span>
  )
}

export function OriginBadge({ origin }) {
  const { label, tone } = originCategory(origin)
  return (
    <Badge tone={tone} title={origin || 'Provenance unavailable'}>
      {label}
    </Badge>
  )
}

export function DetailRow({ label, value }) {
  return (
    <div className="jd-detailrow">
      <span>{label}</span>
      <b>{value}</b>
    </div>
  )
}

export function Legend({ items }) {
  if (!items?.length) return null
  return (
    <div className="jd-legend">
      {items.map((item) => (
        <span key={item.label}>
          <i style={{ background: item.color }} aria-hidden="true" />
          {item.label}
        </span>
      ))}
    </div>
  )
}

export function ExplainBox({ title, children, tone = 'info' }) {
  return (
    <div className={`jd-explain jd-explain-${tone}`}>
      {title && <strong className="jd-explain-title">{title}</strong>}
      <div>{children}</div>
    </div>
  )
}

export function LoadingState({ label = 'Loading backend research data...' }) {
  return (
    <div className="jd-card jd-state-box" role="status" aria-live="polite">
      <div className="jd-spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  )
}

export function ErrorState({ error, offline = false, onRetry }) {
  const message = apiErrorMessage({ message: error, offline })
  return (
    <div className={`jd-card jd-state-box ${offline ? 'jd-state-offline' : 'jd-state-error'}`} role="alert">
      <div className="jd-state-head">
        {offline ? <WifiOff size={18} /> : <AlertTriangle size={18} />}
        <strong>{offline ? 'Backend API offline' : 'Could not load data'}</strong>
      </div>
      <p>{message}</p>
      {onRetry && (
        <button type="button" className="jd-btn jd-btn-secondary" onClick={onRetry}>
          <RefreshCw size={14} /> Retry request
        </button>
      )}
    </div>
  )
}

export function EmptyState({ message = 'No records match the current filter selection.' }) {
  return (
    <div className="jd-empty" role="status">
      <Info size={16} aria-hidden="true" />
      <span>{message}</span>
    </div>
  )
}

export function UnavailableState({ title = 'Not available from backend API', description }) {
  return (
    <div className="jd-unavailable">
      <div className="jd-unavailable-head">
        <Badge tone="neutral">UNAVAILABLE VIA API</Badge>
        <strong>{title}</strong>
      </div>
      {description && <p className="jd-sub">{description}</p>}
    </div>
  )
}

export function DataGate({ state, emptyMessage, children }) {
  if (state.loading && !state.data) return <LoadingState />
  if (state.error) return <ErrorState error={state.error} offline={state.offline} onRetry={state.retry} />
  if (state.data == null) return <EmptyState message={emptyMessage} />
  if (Array.isArray(state.data) && state.data.length === 0) return <EmptyState message={emptyMessage} />
  return children(state.data)
}

export function DownloadButton({ href, children = 'Download CSV', className = '' }) {
  return (
    <a className={`jd-btn jd-btn-secondary ${className}`} href={href} download>
      <Download size={14} aria-hidden="true" />
      <span>{children}</span>
    </a>
  )
}
