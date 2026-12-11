import { useMemo, useState } from 'react'
import { endpoints } from '../api.js'
import { useApi } from '../hooks/useApi.js'
import { PageHeading, SharedFilters } from '../components/Layout.jsx'
import { Badge, Card, DataGate, EmptyState, ExplainBox } from '../components/Ui.jsx'
import {
  CorrelationHeatmap,
  HorizontalBarList,
  MultiSiteLineChart,
  SeasonalBoxPlot,
  VerticalBarChart,
} from '../components/Charts.jsx'
import { computeSeasonalBoxStats, fmt } from '../utils/format.js'

const FEATURE_GROUPS = {
  key: {
    label: 'Key drivers (8)',
    keys: [
      'mp_concentration_particles_m3',
      'discharge_m3_s',
      'rainfall_mm',
      'population_density_km2',
      'untreated_sewage_mld',
      'industrial_discharge_mld',
      'turbidity_ntu',
      'water_temperature_c',
    ],
  },
  hydrology: {
    label: 'Hydrology & weather (8)',
    keys: [
      'mp_concentration_particles_m3',
      'discharge_m3_s',
      'flow_velocity_m_s',
      'rainfall_mm',
      'air_temperature_c',
      'humidity_pct',
      'wind_speed_m_s',
      'solar_radiation_daily_mean',
    ],
  },
  water: {
    label: 'Water quality (8)',
    keys: [
      'mp_concentration_particles_m3',
      'water_temperature_c',
      'ph',
      'do_mg_l',
      'bod_mg_l',
      'turbidity_ntu',
      'conductivity_us_cm',
      'tds_mg_l',
    ],
  },
  human: {
    label: 'Human & land cover (7)',
    keys: [
      'mp_concentration_particles_m3',
      'population_density_km2',
      'untreated_sewage_mld',
      'industrial_discharge_mld',
      'urban_land_pct',
      'agricultural_land_pct',
      'forest_land_pct',
    ],
  },
}

function sliceMatrix(heatmapData, selectedKeys) {
  if (!heatmapData?.features?.length) return { labels: [], pearson: [], spearman: [] }
  const indices = selectedKeys
    .map((k) => heatmapData.features.indexOf(k))
    .filter((i) => i >= 0)
  const labels = indices.map((i) => heatmapData.labels[i])
  const pearson = indices.map((i) => indices.map((j) => heatmapData.pearson?.[i]?.[j] ?? null))
  const spearman = indices.map((i) => indices.map((j) => heatmapData.spearman?.[i]?.[j] ?? null))
  return { labels, pearson, spearman }
}

export function AnalyticsPage({ meta, siteId, setSiteId, year, setYear, season, setSeason }) {
  const [matrixScope, setMatrixScope] = useState('basin')
  const [featureGroup, setFeatureGroup] = useState('key')

  const analyticsState = useApi(endpoints.analytics())
  const heatmapState = useApi(
    endpoints.heatmaps(matrixScope === 'site' ? siteId : ''),
    [matrixScope, siteId],
  )
  const historyState = useApi(siteId ? endpoints.history(siteId, year) : '', [siteId, year])

  const selectedSite = useMemo(
    () => (meta?.sites || []).find((s) => s.site_id === siteId),
    [meta, siteId],
  )

  const sliced = useMemo(
    () => sliceMatrix(heatmapState.data, FEATURE_GROUPS[featureGroup].keys),
    [heatmapState.data, featureGroup],
  )

  const seasonalBoxStats = useMemo(
    () => computeSeasonalBoxStats(historyState.data?.rows || []),
    [historyState.data],
  )

  const { multiYearData, locationNames, siteYearGrid, gridYears, gridMax } = useMemo(() => {
    const annual = analyticsState.data?.annual || []
    if (!annual.length) {
      return { multiYearData: [], locationNames: [], siteYearGrid: [], gridYears: [], gridMax: 1 }
    }
    const yearsSet = Array.from(new Set(annual.map((r) => r.year))).sort((a, b) => a - b)
    const siteList = Array.from(
      new Map(annual.map((r) => [r.site_id, r.location])).entries(),
    ).sort((a, b) => a[0].localeCompare(b[0]))

    const byYear = yearsSet.map((y) => {
      const entry = { year: y }
      for (const r of annual) {
        if (r.year === y) entry[r.location] = r.concentration
      }
      return entry
    })

    const grid = siteList.map(([sid, loc]) => ({
      site_id: sid,
      location: loc,
      values: yearsSet.map((y) => {
        const match = annual.find((r) => r.site_id === sid && r.year === y)
        return { year: y, value: match?.concentration ?? null }
      }),
    }))

    const maxVal = Math.max(...annual.map((r) => Number(r.concentration) || 0), 0.1)
    return {
      multiYearData: byYear,
      locationNames: siteList.map(([, loc]) => loc),
      siteYearGrid: grid,
      gridYears: yearsSet,
      gridMax: maxVal,
    }
  }, [analyticsState.data])

  const seasonalBars = useMemo(() => {
    const all = (analyticsState.data?.seasonal || []).filter((r) => r.site_id === siteId)
    return season === 'All seasons' ? all : all.filter((r) => r.season === season)
  }, [analyticsState.data, siteId, season])

  const corrControls = (
    <div className="jd-inline-controls">
      <select
        aria-label="Correlation variable group"
        value={featureGroup}
        onChange={(e) => setFeatureGroup(e.target.value)}
      >
        {Object.entries(FEATURE_GROUPS).map(([k, spec]) => (
          <option key={k} value={k}>
            {spec.label}
          </option>
        ))}
      </select>
      <select
        aria-label="Correlation scope"
        value={matrixScope}
        onChange={(e) => setMatrixScope(e.target.value)}
      >
        <option value="basin">All 8 locations</option>
        <option value="site">{selectedSite?.location || 'Selected location'} only</option>
      </select>
    </div>
  )

  return (
    <div className="jd-page">
      <PageHeading
        title="Environmental analytics"
        subtitle="Explore statistical associations, seasonal variation, and multi-year basin profiles from the backend dataset."
        scope={analyticsState.data?.scope || meta?.scope}
        filters={
          <SharedFilters
            meta={meta}
            year={year}
            setYear={setYear}
            season={season}
            setSeason={setSeason}
            siteId={siteId}
            setSiteId={setSiteId}
          />
        }
      />

      <div className="jd-grid jd-two">
        <Card
          title="Pearson correlation"
          subtitle={`Linear feature relationships · ${
            heatmapState.data ? `n = ${heatmapState.data.n.toLocaleString('en-IN')} rows` : 'loading'
          }`}
          action={corrControls}
        >
          <DataGate state={heatmapState} emptyMessage="Correlation matrix unavailable.">
            {() => <CorrelationHeatmap labels={sliced.labels} matrix={sliced.pearson} method="Pearson" />}
          </DataGate>
        </Card>

        <Card
          title="Spearman correlation"
          subtitle={`Rank-based feature relationships · ${
            matrixScope === 'site' ? selectedSite?.location || siteId : 'all locations'
          }`}
          action={<Badge tone="neutral">{FEATURE_GROUPS[featureGroup].label}</Badge>}
        >
          <DataGate state={heatmapState} emptyMessage="Spearman matrix unavailable.">
            {() => <CorrelationHeatmap labels={sliced.labels} matrix={sliced.spearman} method="Spearman" />}
          </DataGate>
        </Card>

        <Card
          title="Seasonal distribution"
          subtitle={`${selectedSite?.location || 'Selected location'} · ${year} weekly simulated quantiles`}
        >
          <DataGate state={historyState} emptyMessage="Weekly history unavailable for seasonal boxplots.">
            {() => <SeasonalBoxPlot stats={seasonalBoxStats} />}
          </DataGate>
        </Card>

        <Card
          title="Location-wise historical profiles"
          subtitle="Day-weighted annual simulated concentration across all 8 locations (particles/m³)"
        >
          <DataGate state={analyticsState} emptyMessage="Annual multi-site series unavailable.">
            {() => (
              <MultiSiteLineChart
                data={multiYearData}
                series={locationNames}
                selectedLocation={selectedSite?.location}
                height={250}
              />
            )}
          </DataGate>
        </Card>
      </div>

      <div className="jd-grid jd-two">
        <Card
          title="Basin-wide annual concentration matrix"
          subtitle="Locations × study years (particles/m³) · click any cell to update location & year"
        >
          <DataGate state={analyticsState} emptyMessage="Annual matrix unavailable.">
            {() =>
              siteYearGrid.length ? (
                <div className="jd-heat-scroll">
                  <div
                    className="jd-heat"
                    style={{
                      gridTemplateColumns: `108px repeat(${gridYears.length}, minmax(44px, 1fr))`,
                    }}
                  >
                    <span />
                    {gridYears.map((y) => (
                      <span key={y} className="jd-heat-label">
                        {y}
                      </span>
                    ))}
                    {siteYearGrid.map((row) => (
                      <div key={row.site_id} className="jd-heat-row-contents">
                        <span
                          className={`jd-heat-label jd-heat-rowlabel ${
                            row.site_id === siteId ? 'is-active' : ''
                          }`}
                        >
                          {row.location}
                        </span>
                        {row.values.map((cell) => {
                          const ratio = cell.value != null ? cell.value / gridMax : 0
                          const isSelected = row.site_id === siteId && cell.year === year
                          return (
                            <button
                              key={`${row.site_id}-${cell.year}`}
                              type="button"
                              className={`jd-heat-cell jd-heat-btn ${isSelected ? 'is-selected' : ''}`}
                              style={{
                                background: `rgba(7, 139, 139, ${Math.min(0.92, ratio * 0.85 + 0.08)})`,
                                color: ratio > 0.58 ? '#ffffff' : '#163b47',
                              }}
                              title={`${row.location} · ${cell.year}: ${fmt(cell.value, 3)} particles/m³`}
                              onClick={() => {
                                setSiteId(row.site_id)
                                setYear(cell.year)
                              }}
                            >
                              {cell.value != null ? cell.value.toFixed(2) : '—'}
                            </button>
                          )
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <EmptyState message="Annual matrix has no rows." />
              )
            }
          </DataGate>
        </Card>

        <Card
          title="Multi-year seasonal means"
          subtitle={`${selectedSite?.location || 'Selected location'} · ${season} · all study years combined`}
        >
          <DataGate state={analyticsState} emptyMessage="Seasonal summary unavailable.">
            {() =>
              seasonalBars.length ? (
                <VerticalBarChart
                  data={seasonalBars.map((r) => ({
                    label: r.season,
                    value: r.mean_concentration,
                  }))}
                  unit="particles/m³"
                  height={230}
                />
              ) : (
                <EmptyState message="No seasonal rows match the selected location and season." />
              )
            }
          </DataGate>
        </Card>
      </div>

      <div className="jd-grid jd-two">
        <Card
          title="Top target correlations"
          subtitle="Dataset-wide Pearson correlation with simulated microplastic concentration"
        >
          <DataGate state={analyticsState} emptyMessage="Correlations unavailable.">
            {(data) => (
              <HorizontalBarList
                items={(data.correlations || []).slice(0, 12).map((c) => ({
                  key: c.feature,
                  label: c.label,
                  value: c.correlation,
                  color: c.correlation < 0 ? '#2276b6' : '#078b8b',
                }))}
                signed
                digits={3}
                maxOverride={1}
              />
            )}
          </DataGate>
        </Card>

        <Card title="Statistical interpretation" subtitle="Scope and caveats for these correlations">
          <ExplainBox>
            {heatmapState.data?.scope ||
              'Unweighted descriptive correlations across simulated outcomes; serial dependence and synthetic assumptions limit inference.'}{' '}
            Comparing Pearson (linear) and Spearman (rank) matrices helps detect non-linear or outlier-sensitive
            patterns across hydrological, water-quality, and anthropogenic proxy variables.{' '}
            <strong>Correlation reflects association in the simulated dataset and does not prove causation.</strong>
          </ExplainBox>
        </Card>
      </div>
    </div>
  )
}
