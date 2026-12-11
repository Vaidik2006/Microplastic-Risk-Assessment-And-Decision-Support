import { useMemo, useState } from 'react'
import { Pause, Play, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react'
import { EmptyState, Legend } from './Ui.jsx'
import { fmt, fmtCompact, relativeLevel } from '../utils/format.js'

const LABEL_OFFSETS = {
  G01: { dx: 14, dy: -6, anchor: 'start' },
  G02: { dx: 14, dy: 13, anchor: 'start' },
  G03: { dx: 14, dy: 4, anchor: 'start' },
  G04: { dx: -14, dy: 14, anchor: 'end' },
  G05: { dx: -10, dy: 21, anchor: 'end' },
  G06: { dx: 8, dy: -15, anchor: 'start' },
  G07: { dx: 0, dy: -16, anchor: 'middle' },
  G08: { dx: -8, dy: -15, anchor: 'end' },
}

function buildSmoothPath(points) {
  if (!points.length) return ''
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(0, i - 1)]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[Math.min(points.length - 1, i + 2)]
    const cp1x = p1.x + (p2.x - p0.x) / 6
    const cp1y = p1.y + (p2.y - p0.y) / 6
    const cp2x = p2.x - (p3.x - p1.x) / 6
    const cp2y = p2.y - (p3.y - p1.y) / 6
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`
  }
  return d
}

export function RiverMap({
  sites = [],
  overview = [],
  locationMetrics = [],
  selectedSiteId,
  onSelectSite,
  year,
}) {
  const [layer, setLayer] = useState('concentration')
  const [flowActive, setFlowActive] = useState(true)
  const [zoom, setZoom] = useState(1)
  const [hovered, setHovered] = useState(null)

  const overviewById = useMemo(
    () => Object.fromEntries((overview || []).map((row) => [row.site_id, row])),
    [overview],
  )

  const metricsByLocation = useMemo(
    () => Object.fromEntries((locationMetrics || []).map((row) => [row.location, row])),
    [locationMetrics],
  )

  const validCoords = useMemo(
    () =>
      Array.isArray(sites) &&
      sites.length > 0 &&
      sites.every(
        (s) =>
          s.latitude_approx != null &&
          s.longitude_approx != null &&
          Number.isFinite(Number(s.latitude_approx)) &&
          Number.isFinite(Number(s.longitude_approx)),
      ),
    [sites],
  )

  const concValues = useMemo(
    () => (overview || []).map((o) => Number(o.concentration)).filter(Number.isFinite),
    [overview],
  )
  const fluxValues = useMemo(
    () => (overview || []).map((o) => Number(o.flux)).filter(Number.isFinite),
    [overview],
  )
  const rmseValues = useMemo(
    () => (locationMetrics || []).map((m) => Number(m.rmse)).filter(Number.isFinite),
    [locationMetrics],
  )

  const projected = useMemo(() => {
    if (!validCoords) return []
    const lats = sites.map((s) => Number(s.latitude_approx))
    const lons = sites.map((s) => Number(s.longitude_approx))
    const minLat = Math.min(...lats)
    const maxLat = Math.max(...lats)
    const minLon = Math.min(...lons)
    const maxLon = Math.max(...lons)

    return sites.map((site, idx) => {
      const x = 70 + ((Number(site.longitude_approx) - minLon) / (maxLon - minLon || 1)) * 515
      let y = 42 + ((maxLat - Number(site.latitude_approx)) / (maxLat - minLat || 1)) * 255
      // Slight visual separation when Rishikesh/Haridwar share very close approximate coordinates
      if (site.site_id === 'G01') y = Math.max(36, y - 6)
      if (site.site_id === 'G02') y = y + 10

      const ov = overviewById[site.site_id]
      const locMetric = metricsByLocation[site.location]
      const conc = ov?.concentration
      const flux = ov?.flux
      const rmse = locMetric?.rmse

      let color = '#078b8b'
      let radius = 8
      if (layer === 'concentration') {
        color = relativeLevel(conc, concValues).color
      } else if (layer === 'flux') {
        const ratio =
          fluxValues.length && Number.isFinite(Number(flux))
            ? (Number(flux) - Math.min(...fluxValues)) /
              (Math.max(...fluxValues) - Math.min(...fluxValues) || 1)
            : 0.5
        color = ratio > 0.67 ? '#1d5e96' : ratio > 0.33 ? '#2276b6' : '#56a6c2'
        radius = 7 + ratio * 4
      } else if (layer === 'error') {
        const ratio =
          rmseValues.length && Number.isFinite(Number(rmse))
            ? (Number(rmse) - Math.min(...rmseValues)) /
              (Math.max(...rmseValues) - Math.min(...rmseValues) || 1)
            : 0.5
        color = '#7b6ba6'
        radius = 6.5 + ratio * 5.5
      }

      return {
        ...site,
        x,
        y,
        color,
        radius,
        conc,
        flux,
        rmse,
        offset: LABEL_OFFSETS[site.site_id] || { dx: 12, dy: idx % 2 ? 16 : -10, anchor: 'start' },
      }
    })
  }, [validCoords, sites, overviewById, metricsByLocation, layer, concValues, fluxValues, rmseValues])

  if (!validCoords) {
    return <EmptyState message="Approximate site coordinates are unavailable from the backend API; schematic map omitted." />
  }

  const riverPath = buildSmoothPath(projected)
  const legendItems =
    layer === 'concentration'
      ? [
          { color: '#28866b', label: 'Lower tertile (relative within year)' },
          { color: '#c18a28', label: 'Middle tertile' },
          { color: '#cc5752', label: 'Upper tertile (not a regulatory cutoff)' },
        ]
      : layer === 'flux'
        ? [
            { color: '#56a6c2', label: 'Lower nominal flux' },
            { color: '#1d5e96', label: 'Higher nominal flux (particles/s)' },
          ]
        : [
            { color: '#7b6ba6', label: 'Larger marker = higher held-out test RMSE (2024–2025)' },
          ]

  return (
    <div className="jd-rivermap">
      <div className="jd-maptools">
        <div className="jd-btnrow">
          <select
            aria-label="Schematic map layer"
            value={layer}
            onChange={(e) => setLayer(e.target.value)}
          >
            <option value="concentration">Concentration layer (simulated)</option>
            <option value="flux">Nominal flux layer</option>
            <option value="error">Held-out RMSE layer (2024–2025)</option>
          </select>
          <button
            type="button"
            className="jd-btn jd-btn-secondary jd-btn-sm"
            onClick={() => setFlowActive((f) => !f)}
            aria-pressed={!flowActive}
          >
            {flowActive ? <Pause size={13} /> : <Play size={13} />}
            <span>{flowActive ? 'Pause flow' : 'Play flow'}</span>
          </button>
        </div>

        <div className="jd-mapzoom" role="group" aria-label="Map zoom controls">
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => setZoom((z) => Math.max(1, Number((z - 0.2).toFixed(2))))}
          >
            <ZoomOut size={14} />
          </button>
          <button
            type="button"
            aria-label="Reset zoom"
            onClick={() => setZoom(1)}
          >
            <RotateCcw size={13} />
          </button>
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.2).toFixed(2))))}
          >
            <ZoomIn size={14} />
          </button>
        </div>
      </div>

      <div className={`jd-mapwrap ${flowActive ? '' : 'is-paused'}`}>
        <svg
          viewBox="0 0 650 350"
          role="img"
          aria-label="Schematic Ganga basin map with selectable study locations based on approximate coordinates"
        >
          <defs>
            <pattern id="jd-map-grid" width="50" height="50" patternUnits="userSpaceOnUse">
              <path d="M50 0H0V50" fill="none" stroke="#dce6da" strokeWidth="0.8" />
            </pattern>
          </defs>
          <rect width="650" height="350" fill="#edf2e8" />
          <rect width="650" height="350" fill="url(#jd-map-grid)" />

          <g transform={`translate(${325 * (1 - zoom)} ${175 * (1 - zoom)}) scale(${zoom})`}>
            <path d="M0 0H225L193 38L153 56L115 43L100 74L0 94Z" fill="#d6e2ce" />
            <path d="M0 210 Q140 180 260 252 T650 315V350H0Z" fill="#e2ebdd" />
            <path
              d="M0 145Q210 117 390 220T650 255"
              stroke="#d4dfd2"
              strokeWidth="1.5"
              fill="none"
              strokeDasharray="6 5"
            />
            <path
              d="M125 0Q210 190 395 145T650 192"
              stroke="#d4dfd2"
              strokeWidth="1.5"
              fill="none"
              strokeDasharray="6 5"
            />
            <text x="166" y="48" fill="#8fa28d" fontSize="11" letterSpacing="3">
              HIMALAYAN FOOTHILLS
            </text>
            <text x="208" y="148" fill="#8fa28d" fontSize="14" letterSpacing="3">
              GANGETIC PLAIN
            </text>
            <text x="466" y="228" fill="#8fa28d" fontSize="11" letterSpacing="2">
              LOWER BASIN
            </text>

            <path
              d={riverPath}
              stroke="#b8dce5"
              strokeWidth="20"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={riverPath}
              stroke="#258fb9"
              strokeWidth="7.5"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              className="jd-river-flow"
              d={riverPath}
              stroke="#e7faff"
              strokeWidth="2.3"
              fill="none"
              strokeDasharray="5 17"
              strokeLinecap="round"
            />

            {projected.map((pt) => {
              const isSelected = pt.site_id === selectedSiteId
              return (
                <g
                  key={pt.site_id}
                  className={`jd-station ${isSelected ? 'is-selected' : ''}`}
                  tabIndex={0}
                  role="button"
                  aria-pressed={isSelected}
                  aria-label={`${pt.location} (${pt.site_id})${
                    pt.conc != null ? `, ${fmt(pt.conc)} simulated particles per cubic metre` : ''
                  }`}
                  onClick={() => onSelectSite(pt.site_id)}
                  onMouseEnter={() => setHovered(pt)}
                  onMouseLeave={() => setHovered(null)}
                  onFocus={() => setHovered(pt)}
                  onBlur={() => setHovered(null)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      onSelectSite(pt.site_id)
                    }
                  }}
                >
                  {isSelected && (
                    <circle cx={pt.x} cy={pt.y} r={pt.radius + 9} fill="#087e8c" opacity="0.22" />
                  )}
                  <circle
                    className="jd-pin"
                    cx={pt.x}
                    cy={pt.y}
                    r={isSelected ? pt.radius + 1.5 : pt.radius}
                    fill={pt.color}
                    stroke="#ffffff"
                    strokeWidth="2.5"
                  />
                  <text
                    className="jd-maplabel"
                    x={pt.x + pt.offset.dx}
                    y={pt.y + pt.offset.dy}
                    textAnchor={pt.offset.anchor}
                  >
                    {pt.location}
                  </text>
                </g>
              )
            })}
          </g>

          <g transform="translate(606 20)" aria-hidden="true">
            <path d="M0 19L8 0L16 19L8 14Z" fill="#526c75" />
            <text x="8" y="-3" textAnchor="middle" fontSize="10" fill="#526c75">
              N
            </text>
          </g>
          <text x="14" y="336" fontSize="10" fill="#58746d">
            SCHEMATIC · approximate site coordinates, not GIS geometry or a basemap
          </text>
        </svg>

        {hovered && (
          <div className="jd-map-tooltip" role="status">
            <strong>
              {hovered.location} ({hovered.site_id})
            </strong>
            <span>
              {hovered.conc != null
                ? `${fmt(hovered.conc)} particles/m³ (${year || 'annual'} simulated mean)`
                : 'Annual summary unavailable'}
            </span>
            {layer === 'flux' && hovered.flux != null && (
              <span>Nominal flux: {fmtCompact(hovered.flux)} particles/s</span>
            )}
            {layer === 'error' && hovered.rmse != null && (
              <span>2024–2025 test RMSE: {fmt(hovered.rmse)} particles/m³</span>
            )}
          </div>
        )}
      </div>

      <Legend items={legendItems} />

      <div className="jd-stationlist" role="group" aria-label="Quick location selector">
        {sites.map((site) => (
          <button
            key={site.site_id}
            type="button"
            className={site.site_id === selectedSiteId ? 'is-selected' : ''}
            aria-pressed={site.site_id === selectedSiteId}
            onClick={() => onSelectSite(site.site_id)}
          >
            {site.location}
          </button>
        ))}
      </div>

      <p className="jd-smallnote">
        Schematic coordinate placement only. Animated flow lines are decorative and do not simulate microplastic transport.
      </p>
    </div>
  )
}
