import { useMemo } from 'react'
import { BarChart3, MapPin, TrendingUp, Waves } from 'lucide-react'
import { endpoints, getDownloadUrl } from '../api.js'
import { useApi } from '../hooks/useApi.js'
import { PageHeading, SharedFilters } from '../components/Layout.jsx'
import { Badge, Card, DataGate, DownloadButton, EmptyState, ExplainBox, KpiCard } from '../components/Ui.jsx'
import { RiverMap } from '../components/RiverMap.jsx'
import { HorizontalBarList, TrendLineChart } from '../components/Charts.jsx'
import { StationIntelligenceCard } from '../components/StationIntelligenceCard.jsx'
import { filterRowsBySeason, fmt, fmtCompact, relativeLevel } from '../utils/format.js'

export function OverviewPage({ meta, siteId, setSiteId, year, setYear, season, setSeason }) {
  const overviewState = useApi(endpoints.overview(year), [year])
  const historyState = useApi(siteId ? endpoints.history(siteId, year) : '', [siteId, year])
  const metricsState = useApi(endpoints.metrics())
  const analyticsState = useApi(endpoints.analytics())
  const evalState = useApi(endpoints.evaluation())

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

  const filteredHistoryRows = useMemo(
    () => filterRowsBySeason(historyState.data?.rows || [], season),
    [historyState.data, season],
  )

  const evalByWeek = useMemo(() => {
    const map = {}
    for (const row of evalState.data || []) {
      if (row.site_id === siteId && Number(String(row.week_start).slice(0, 4)) === Number(year)) {
        map[row.week_start] = row
      }
    }
    return map
  }, [evalState.data, siteId, year])

  const mergedWeeklyRows = useMemo(
    () =>
      filteredHistoryRows.map((r) => ({
        ...r,
        lower: evalByWeek[r.week_start]?.lower ?? null,
        upper: evalByWeek[r.week_start]?.upper ?? null,
      })),
    [filteredHistoryRows, evalByWeek],
  )

  const hasIntervalBand = mergedWeeklyRows.some((r) => r.lower != null && r.upper != null)

  const seasonalSummary = useMemo(() => {
    if (!filteredHistoryRows.length) return null
    const totalDays = filteredHistoryRows.reduce((s, r) => s + Number(r.days_in_period || 0), 0) || 1
    const mean =
      filteredHistoryRows.reduce(
        (s, r) => s + Number(r.mp_concentration_particles_m3 || 0) * Number(r.days_in_period || 0),
        0,
      ) / totalDays
    return { mean, count: filteredHistoryRows.length }
  }, [filteredHistoryRows])

  const selectedModel = metricsState.data?.selected
  const heldOutR2 = selectedModel ? metricsState.data?.metrics?.[selectedModel]?.test?.r2 : null

  return (
    <div className="jd-page">
      <PageHeading
        title="River intelligence overview"
        subtitle={`Explore simulated microplastic concentration profiles, hydrological context, and station comparisons for ${year}.`}
        scope={meta?.scope}
        filters={
          <SharedFilters
            meta={meta}
            year={year}
            setYear={setYear}
            season={season}
            setSeason={setSeason}
            siteId={siteId}
            setSiteId={setSiteId}
            extra={<DownloadButton href={getDownloadUrl()}>Dataset CSV</DownloadButton>}
          />
        }
      />

      <DataGate state={overviewState} emptyMessage={`No overview summary returned for ${year}.`}>
        {(overviewRows) => {
          const chosenOverview = overviewRows.find((r) => r.site_id === siteId) || overviewRows[0]
          const allConc = overviewRows.map((r) => Number(r.concentration))
          const basinMean = allConc.reduce((sum, v) => sum + v, 0) / (allConc.length || 1)
          const topSite = [...overviewRows].sort((a, b) => b.concentration - a.concentration)[0]
          const barItems = overviewRows.map((r) => ({
            key: r.site_id,
            label: r.location,
            value: r.concentration,
            color: relativeLevel(r.concentration, allConc).color,
          }))

          return (
            <>
              <div className="jd-grid jd-four">
                <KpiCard
                  label="Study locations"
                  value={String(overviewRows.length).padStart(2, '0')}
                  unit="Ganga main-channel points"
                  icon={MapPin}
                />
                <KpiCard
                  label="Basin mean concentration"
                  value={fmt(basinMean, 3)}
                  unit={`particles/m³ · ${year} simulated`}
                  icon={Waves}
                />
                <KpiCard
                  label="Highest-mean location"
                  value={topSite ? topSite.location : '—'}
                  unit={topSite ? `${fmt(topSite.concentration, 3)} particles/m³ · annual` : 'Unavailable'}
                  icon={TrendingUp}
                />
                <KpiCard
                  label="Held-out test R²"
                  value={heldOutR2 != null ? fmt(heldOutR2, 3) : '—'}
                  unit={`${selectedModel || 'Selected model'} · 2024–2025 simulator fidelity`}
                  icon={BarChart3}
                />
              </div>

              <div className="jd-grid jd-split">
                <Card
                  title="Ganga river explorer"
                  subtitle="Select a study location to inspect its simulated profile"
                  action={<Badge tone="neutral">{overviewRows.length} locations · schematic</Badge>}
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
                  title="Weekly concentration profile"
                  subtitle={`${chosenOverview?.location || 'Selected site'} · ${year} · ${season}${
                    hasIntervalBand ? ' · with 2024–2025 nominal 90% interval' : ''
                  }`}
                >
                  <DataGate state={historyState} emptyMessage="No weekly history returned for this location and year.">
                    {() =>
                      mergedWeeklyRows.length ? (
                        <TrendLineChart
                          data={mergedWeeklyRows}
                          xKey="week_start"
                          yKey="mp_concentration_particles_m3"
                          seriesName="Simulated concentration"
                          bandLowerKey={hasIntervalBand ? 'lower' : undefined}
                          bandUpperKey={hasIntervalBand ? 'upper' : undefined}
                          height={240}
                        />
                      ) : (
                        <EmptyState message={`No weekly rows fall in ${season} for ${year}.`} />
                      )
                    }
                  </DataGate>
                </Card>

                <Card
                  title="Station concentration comparison"
                  subtitle={`${year} day-weighted annual mean (particles/m³) · click a row to select`}
                  action={<Badge tone="neutral">Annual API view</Badge>}
                >
                  <HorizontalBarList
                    items={barItems}
                    digits={3}
                    selectedKey={siteId}
                    onSelect={(item) => setSiteId(item.key)}
                  />
                  <p className="jd-smallnote">
                    Colors reflect relative tertiles within {year} simulated values, not regulatory or health risk bands.
                  </p>
                </Card>
              </div>

              <Card title="Decision-support summary" subtitle="Context from the selected year's simulated basin profile">
                <ExplainBox>
                  In the {year} retrospective simulation, <strong>{topSite?.location}</strong> shows the highest
                  annual day-weighted simulated mean ({fmt(topSite?.concentration, 3)} particles/m³, nominal flux{' '}
                  {fmtCompact(topSite?.flux, 1)} particles/s), compared with a basin mean of {fmt(basinMean, 3)}{' '}
                  particles/m³ across {overviewRows.length} study locations. Treat this as a research screening cue to
                  prioritize field verification and provenance checks—not as observed pollution, a regulatory
                  exceedance, or proof of local sources.
                </ExplainBox>
              </Card>
            </>
          )
        }}
      </DataGate>
    </div>
  )
}
