import { useEffect, useRef } from 'react'
import { NavLink } from 'react-router-dom'
import {
  Activity,
  BarChart3,
  BrainCircuit,
  ChartNoAxesCombined,
  ClipboardList,
  Database,
  FlaskConical,
  LayoutDashboard,
  Menu,
  ShieldAlert,
  Waves,
  X,
} from 'lucide-react'
import { SEASONS } from '../utils/format.js'

export const NAV_ITEMS = [
  { label: 'Overview', path: '/dashboard', icon: LayoutDashboard },
  { label: 'River Explorer', path: '/explorer', icon: Waves },
  { label: 'Environmental Analytics', path: '/analytics', icon: ChartNoAxesCombined },
  { label: 'ML Model Evaluation', path: '/performance', icon: BarChart3 },
  { label: 'Explainable AI', path: '/explain', icon: BrainCircuit },
  { label: 'Scenario Simulator', path: '/scenario', icon: FlaskConical },
  { label: 'Uncertainty', path: '/uncertainty', icon: ShieldAlert },
  { label: 'Assessment Report', path: '/reports', icon: ClipboardList },
  { label: 'Data & Methodology', path: '/methodology', icon: Database },
]

export function Sidebar({ apiStatus, open, onClose, triggerRef }) {
  const closeBtnRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeBtnRef.current?.focus()

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose()
        triggerRef?.current?.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open, onClose, triggerRef])

  return (
    <>
      <div
        className={`jd-scrim ${open ? 'is-open' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        id="jd-primary-sidebar"
        className={`jd-sidebar ${open ? 'is-open' : ''}`}
        aria-label="Primary workspace navigation"
      >
        <div className="jd-brand">
          <NavLink to="/" className="jd-brand-link" aria-label="JalDarpan home" onClick={onClose}>
            <span className="jd-brand-badge">
              <img
                className="jd-brand-logo"
                src="/assets/jaldarpan-logo.png"
                alt="JalDarpan"
                width="126"
                height="42"
              />
            </span>
            <small className="jd-brand-tagline">River intelligence</small>
          </NavLink>
          <button
            ref={closeBtnRef}
            type="button"
            className="jd-sidebar-close"
            aria-label="Close navigation menu"
            onClick={() => {
              onClose()
              triggerRef?.current?.focus()
            }}
          >
            <X size={18} />
          </button>
        </div>

        <div className="jd-navlabel">Workspace</div>
        <nav className="jd-nav">
          {NAV_ITEMS.map(({ label, path, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              className={({ isActive }) => `jd-navlink ${isActive ? 'active' : ''}`}
              onClick={onClose}
            >
              <span className="jd-navicon" aria-hidden="true">
                <Icon size={16} />
              </span>
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="jd-sidefoot">
          <strong>Research edition · V3</strong>
          <div className="jd-side-status">
            <span
              className={`jd-dot ${
                apiStatus.checking ? 'is-checking' : apiStatus.online ? 'is-online' : 'is-offline'
              }`}
              aria-hidden="true"
            />
            <span>
              {apiStatus.checking
                ? 'Checking backend...'
                : apiStatus.online
                  ? `API connected (${apiStatus.health?.model || 'model ready'})`
                  : 'Backend offline'}
            </span>
          </div>
          <small>Ganga basin simulation workspace</small>
        </div>
      </aside>
    </>
  )
}

export function TopBar({ currentPath, apiStatus, menuOpen, onMenuToggle, triggerRef }) {
  const activeNav =
    NAV_ITEMS.find((item) => item.path === currentPath) ||
    (currentPath === '/literature' ? { label: 'Published Literature' } : NAV_ITEMS[0])

  return (
    <header className="jd-topbar">
      <div className="jd-topbar-left">
        <button
          ref={triggerRef}
          type="button"
          className="jd-mobiletoggle"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-controls="jd-primary-sidebar"
          aria-expanded={menuOpen}
          onClick={onMenuToggle}
        >
          <Menu size={20} />
        </button>
        <div className="jd-crumb">
          <span>Research workspace</span>
          <span className="jd-crumb-sep" aria-hidden="true">/</span>
          <strong>{activeNav.label}</strong>
        </div>
      </div>

      <div className="jd-topright">
        <span className="jd-status-text" role="status" aria-live="polite">
          <i
            className={`jd-dot ${
              apiStatus.checking ? 'is-checking' : apiStatus.online ? 'is-online' : 'is-offline'
            }`}
            aria-hidden="true"
          />
          {apiStatus.checking
            ? 'Checking API'
            : apiStatus.online
              ? `${apiStatus.health?.rows?.toLocaleString('en-IN') || ''} rows live`
              : 'API offline'}
        </span>
        <span className={`jd-mode-pill ${apiStatus.online ? 'is-sim' : 'is-offline'}`}>
          <Activity size={12} aria-hidden="true" />
          {apiStatus.online ? 'RESEARCH SIMULATION' : 'OFFLINE'}
        </span>
      </div>
    </header>
  )
}

export function SharedFilters({
  meta,
  year,
  setYear,
  season,
  setSeason,
  siteId,
  setSiteId,
  showYear = true,
  showSeason = true,
  showSite = true,
  extra,
}) {
  const years = meta?.years || []
  const sites = meta?.sites || []

  return (
    <div className="jd-filters">
      {showYear && (
        <div className="jd-filter-field">
          <label htmlFor="jd-filter-year">YEAR</label>
          <select
            id="jd-filter-year"
            aria-label="Select study year"
            value={year}
            disabled={!years.length}
            onChange={(e) => setYear(Number(e.target.value))}
          >
            {years.length ? (
              years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))
            ) : (
              <option value={year}>{year}</option>
            )}
          </select>
        </div>
      )}

      {showSeason && (
        <div className="jd-filter-field">
          <label htmlFor="jd-filter-season">SEASON</label>
          <select
            id="jd-filter-season"
            aria-label="Select season filter"
            value={season}
            onChange={(e) => setSeason(e.target.value)}
          >
            {SEASONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      )}

      {showSite && (
        <div className="jd-filter-field">
          <label htmlFor="jd-filter-site">LOCATION</label>
          <select
            id="jd-filter-site"
            aria-label="Select monitoring location"
            value={siteId}
            disabled={!sites.length}
            onChange={(e) => setSiteId(e.target.value)}
          >
            {sites.length ? (
              sites.map((s) => (
                <option key={s.site_id} value={s.site_id}>
                  {s.location}
                </option>
              ))
            ) : (
              <option value="">Loading...</option>
            )}
          </select>
        </div>
      )}

      {extra}
    </div>
  )
}

export function PageHeading({
  eyebrow = 'Ganga basin / research workspace',
  title,
  subtitle,
  filters,
  scope,
}) {
  return (
    <>
      <div className="jd-heading">
        <div>
          <div className="jd-eyebrow">{eyebrow}</div>
          <h1>{title}</h1>
          {subtitle && <p className="jd-sub">{subtitle}</p>}
        </div>
        {filters}
      </div>
      {scope && (
        <div className="jd-notice">
          <strong>Research simulation scope: </strong>
          {scope}
        </div>
      )}
    </>
  )
}
