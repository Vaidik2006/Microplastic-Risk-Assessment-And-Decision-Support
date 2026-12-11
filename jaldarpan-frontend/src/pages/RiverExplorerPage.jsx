import { useEffect, useMemo, useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { endpoints, getDownloadUrl } from '../api.js'
import { useApi } from '../hooks/useApi.js'
import { PageHeading, SharedFilters } from '../components/Layout.jsx'
import { Badge, Card, DataGate, DownloadButton, EmptyState, OriginBadge } from '../components/Ui.jsx'
import { RiverMap } from '../components/RiverMap.jsx'
import { TrendLineChart } from '../components/Charts.jsx'
import { StationIntelligenceCard } from '../components/StationIntelligenceCard.jsx'
import { filterRowsBySeason, fmt, fmtCompact, relativeLevel } from '../utils/format.js'

const EXPLORER_FIELDS = [
  'mp_concentration_particles_m3',
  'mp_flux_particles_s',
  'discharge_m3_s',
  'rainfall_mm',
  'flow_velocity_m_s',
  'untreated_sewage_mld',
  'industrial_discharge_mld',
  'turbidity_ntu',
  'ph',
  'do_mg_l',
  'bod_mg_l',
  'water_temperature_c',
]

export function RiverExplorerPage({ meta, siteId, setSiteId, year, setYear, season, setSeason }) {
  const overviewState = useApi(endpoints.overview(year), [year])
  const historyState = useApi(siteId ? endpoints.history(siteId, year) : '', [siteId, year])
  const analyticsState = useApi(endpoints.analytics())
  const metricsState = useApi(endpoints.metrics())

  const [measure, setMeasure] = useState('mp_concentration_particles_m3')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [playing, setPlaying] = useState(false)
  const timerRef = useRef(null)

  const years = useMemo(() => meta?.years || [], [meta])

  useEffect(() => {
    setFromDate('')
    setToDate('')
  }, [siteId, year])

  useEffect(() => {
    if (!playing || !years.length) return undefined
    timerRef.current = window.setInterval(() => {
      setYear((prev) => {
        const idx = years.indexOf(prev)
        if (idx === -1 || idx >= years.length - 1) {
          setPlaying(false)
          return years[years.length - 1]
        }
        return years[idx + 1]
      })
    }, 950)
    return () => window.clearInterval(timerRef.current)
  }, [playing, years, setYear])

  const startPlayback = () => {
    if (!years.length) return
    if (year >= years[years.length - 1]) setYear(years[0])
    setPlaying(true)
  }

  const selectedSiteMeta = useMemo(
    () => (meta?.sites || []).find((s) => s.site_id === siteId),
    [meta, siteId],
  )

  const annualForSite = useMemo(
    () =>
      (analyticsState.data?.annual || [])
        .filter((row) => row.site_id === siteId)
        .sort((a, b) => a.year - b.year),
    [analyticsState.data, siteId],
  )

  const fieldSpec = meta?.fields?.[measure] || { label: measure.replaceAll('_', ' '), unit: '' }

  const seasonalRows = useMemo(
    () => filterRowsBySeason(historyState.data?.rows || [], season),
    [historyState.data, season],
  )

  const dateFilteredRows = useMemo(
    () =>
      seasonalRows.filter(
        (row) => (!fromDate || row.week_start >= fromDate) && (!toDate || row.week_start <= toDate),
      ),
    [seasonalRows, fromDate, toDate],
  )

  const provenanceByWeek = useMemo(() => {
    const map = {}
    for (const row of historyState.data?.provenance || []) {
      map[row.week_start] = row
    }
    return map
  }, [historyState.data])

  const seasonalSummary = useMemo(() => {
    if (!seasonalRows.length) return null
    const totalDays = seasonalRows.reduce((s, r) => s + Number(r.days_in_period || 0), 0) || 1
    const mean =
      seasonalRows.reduce(
        (s, r) => s + Number(r.mp_concentration_particles_m3 || 0) * Number(r.days_in_period || 0),
        0,
      ) / totalDays
    return { mean, count: seasonalRows.length }
  }, [seasonalRows])

  const overviewRows = overviewState.data || []
  const chosenOverview = overviewRows.find((r) => r.site_id === siteId) || overviewRows[0]
  const allConc = overviewRows.map((r) => Number(r.concentration))

  return (
    <div className="jd-page">
      <PageHeading
        title="Interactive river explorer"
        subtitle="Compare study locations, scrub annual historical playback, and inspect weekly records with cell-level provenance."
        scope={meta?.scope}
        filters={
          <SharedFilters
            meta={meta}
            year={year}
            setYear={(y) => {
              setPlaying(false)
              setYear(y)
            }}
            season={season}
            setSeason={setSeason}
            siteId={siteId}
            setSiteId={setSiteId}
            extra={<DownloadButton href={getDownloadUrl()}>Dataset CSV</DownloadButton>}
          />
        }
      />

      <div className="jd-grid jd-split">
        <Card
          title="Ganga river explorer"
          subtitle="Click or focus any station marker to load its weekly profile"
          action={<Badge tone="neutral">{meta?.sites?.length || 0} locations · schematic</Badge>}
        >
          <RiverMap
            sites={meta?.sites || []}
            overview={overviewRows}
            locationMetrics={metricsState.data?.groups?.location || []}
            selectedSiteId={siteId}
            onSelectSite={setSiteId}
            year={year}
          />
        </Card>

        <StationIntelligenceCard
          siteMeta={selectedSiteMeta}
          overviewRow={chosenOverview}
          allOverview={overviewRows}
          annualSeries={annualForSite}
          seasonalSummary={seasonalSummary}
          year={year}
          season={season}
        />
      </div>

      <div className="jd-grid jd-two">
        <Card
          title="Historical playback"
          subtitle={`Annual simulated mean · ${years[0] || ''}–${years.at(-1) || ''}`}
        >
          <div className="jd-btnrow">
            <button
              type="button"
              className="jd-btn"
              onClick={startPlayback}
              disabled={playing || !years.length}
            >
              <Play size={14} /> Play timeline
            </button>
            <button
              type="button"
              className="jd-btn jd-btn-secondary"
              onClick={() => setPlaying(false)}
              disabled={!playing}
            >
              <Pause size={14} /> Stop
            </button>
          </div>

          {years.length > 0 && (
            <div className="jd-range-row">
              <label htmlFor="jd-explorer-year-slider">
                <span>Selected year</span>
                <b>{year}</b>
              </label>
              <input
                id="jd-explorer-year-slider"
                type="range"
                min={years[0]}
                max={years[years.length - 1]}
                step={1}
                value={year}
                onChange={(e) => {
                  setPlaying(false)
                  setYear(Number(e.target.value))
                }}
              />
              <div className="jd-rangeends">
                <span>{years[0]}</span>
                <span>{years[years.length - 1]}</span>
              </div>
            </div>
          )}

          <DataGate state={analyticsState} emptyMessage="Annual series unavailable.">
            {() => (
              <TrendLineChart
                data={annualForSite}
                xKey="year"
                yKey="concentration"
                seriesName={selectedSiteMeta?.location || 'Selected location'}
                height={210}
                xFormatter={(v) => String(v)}
              />
            )}
          </DataGate>
        </Card>

        <Card
          title="Station registry"
          subtitle={`${year} day-weighted annual summaries · approximate coordinates`}
        >
          <DataGate state={overviewState} emptyMessage="Station registry unavailable.">
            {(rows) => (
              <div className="jd-tablewrap">
                <table>
                  <thead>
                    <tr>
                      <th>Location</th>
                      <th className="jd-numcell">Concentration</th>
                      <th className="jd-numcell">Discharge</th>
                      <th>Relative tier</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => {
                      const tier = relativeLevel(r.concentration, allConc)
                      return (
                        <tr key={r.site_id} className={r.site_id === siteId ? 'jd-bestrow' : ''}>
                          <td>
                            <button
                              type="button"
                              className="jd-btn jd-btn-secondary jd-btn-sm"
                              onClick={() => setSiteId(r.site_id)}
                            >
                              {r.location}
                            </button>
                          </td>
                          <td className="jd-numcell">{fmt(r.concentration, 3)}</td>
                          <td className="jd-numcell">{fmtCompact(r.discharge, 1)} m³/s</td>
                          <td>
                            <Badge tone={tier.tone}>{tier.label}</Badge>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </DataGate>
          <p className="jd-smallnote">
            Relative tiers split the {year} simulated values into basin tertiles; they are not regulatory risk classes.
          </p>
        </Card>
      </div>

      <Card
        title={`${selectedSiteMeta?.location || 'Selected location'} weekly environmental profile`}
        subtitle={`Weekly records for ${year} · ${season} (${dateFilteredRows.length} weeks shown)`}
        action={
          <div className="jd-inline-controls">
            <select
              aria-label="Weekly measure"
              value={measure}
              onChange={(e) => setMeasure(e.target.value)}
            >
              {EXPLORER_FIELDS.map((key) => {
                const f = meta?.fields?.[key]
                return (
                  <option key={key} value={key}>
                    {f ? `${f.label} (${f.unit})` : key}
                  </option>
                )
              })}
            </select>
            <input
              type="date"
              aria-label="Filter start date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
            />
            <input
              type="date"
              aria-label="Filter end date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
            />
          </div>
        }
      >
        <DataGate state={historyState} emptyMessage="No weekly history returned.">
          {() =>
            dateFilteredRows.length ? (
              <TrendLineChart
                data={dateFilteredRows}
                xKey="week_start"
                yKey={measure}
                yLabel={fieldSpec.unit}
                seriesName={fieldSpec.label}
                height={265}
              />
            ) : (
              <EmptyState message="No weekly records match the selected season and date range." />
            )
          }
        </DataGate>
      </Card>

      <Card
        title="Weekly records & cell-level provenance"
        subtitle="Hover over any provenance badge to view the backend source description for that cell."
      >
        <DataGate state={historyState} emptyMessage="No weekly records available.">
          {() =>
            dateFilteredRows.length ? (
              <div className="jd-tablewrap jd-table-tall">
                <table>
                  <thead>
                    <tr>
                      <th>Week start</th>
                      <th>Concentration (particles/m³)</th>
                      <th>Nominal flux (particles/s)</th>
                      <th>Rainfall (mm)</th>
                      <th>Discharge (m³/s)</th>
                      <th>pH</th>
                      <th>DO (mg/L)</th>
                      <th>BOD (mg/L)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dateFilteredRows.map((row) => {
                      const prov = provenanceByWeek[row.week_start] || {}
                      return (
                        <tr key={row.week_start}>
                          <td>{row.week_start}</td>
                          <td>
                            <span className="jd-origin-cell">
                              <span>{fmt(row.mp_concentration_particles_m3, 3)}</span>
                              <OriginBadge origin={prov.mp_concentration_particles_m3} />
                            </span>
                          </td>
                          <td>
                            <span className="jd-origin-cell">
                              <span>{fmtCompact(row.mp_flux_particles_s, 1)}</span>
                              <OriginBadge origin={prov.mp_flux_particles_s} />
                            </span>
                          </td>
                          <td>
                            <span className="jd-origin-cell">
                              <span>{fmtCompact(row.rainfall_mm, 1)}</span>
                              <OriginBadge origin={prov.rainfall_mm} />
                            </span>
                          </td>
                          <td>
                            <span className="jd-origin-cell">
                              <span>{fmtCompact(row.discharge_m3_s, 1)}</span>
                              <OriginBadge origin={prov.discharge_m3_s} />
                            </span>
                          </td>
                          <td>
                            <span className="jd-origin-cell">
                              <span>{fmt(row.ph, 2)}</span>
                              <OriginBadge origin={prov.ph} />
                            </span>
                          </td>
                          <td>
                            <span className="jd-origin-cell">
                              <span>{fmt(row.do_mg_l, 2)}</span>
                              <OriginBadge origin={prov.do_mg_l} />
                            </span>
                          </td>
                          <td>
                            <span className="jd-origin-cell">
                              <span>{fmt(row.bod_mg_l, 2)}</span>
                              <OriginBadge origin={prov.bod_mg_l} />
                            </span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState message="No weekly rows match the active filter." />
            )
          }
        </DataGate>
      </Card>
    </div>
  )
}
