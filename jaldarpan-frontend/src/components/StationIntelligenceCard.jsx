import { useNavigate } from 'react-router-dom'
import { Badge, Card, DetailRow, EmptyState } from './Ui.jsx'
import { TrendLineChart } from './Charts.jsx'
import { fmt, fmtCompact, relativeLevel } from '../utils/format.js'

export function StationIntelligenceCard({
  siteMeta,
  overviewRow,
  allOverview = [],
  annualSeries = [],
  seasonalSummary,
  year,
  season,
}) {
  const navigate = useNavigate()

  if (!siteMeta && !overviewRow) {
    return (
      <Card title="Station intelligence" subtitle="Select a location on the schematic map">
        <EmptyState message="Station metadata is loading or unavailable." />
      </Card>
    )
  }

  const allConc = allOverview.map((r) => r.concentration)
  const level = relativeLevel(overviewRow?.concentration, allConc)
  const displayedVal =
    season !== 'All seasons' && seasonalSummary?.mean != null
      ? seasonalSummary.mean
      : overviewRow?.concentration

  return (
    <Card
      title={siteMeta?.location || overviewRow?.location || 'Selected location'}
      subtitle="Station intelligence · simulated profile"
      action={<Badge tone={level.tone}>{level.label}</Badge>}
    >
      <div className="jd-station-detail">
        <div className="jd-big-metric">
          <span>{fmt(displayedVal, 3)}</span>
          <small>particles/m³</small>
        </div>
        <div className="jd-sub">
          {season === 'All seasons'
            ? `Day-weighted annual simulated mean · ${year}`
            : `${season} simulated mean (${seasonalSummary?.count || 0} weeks) · ${year}`}
        </div>

        <div className="jd-detail-list">
          <DetailRow label="Station ID" value={siteMeta?.site_id || overviewRow?.site_id || '—'} />
          <DetailRow
            label="Coordinates (approx.)"
            value={
              siteMeta?.latitude_approx != null
                ? `${Number(siteMeta.latitude_approx).toFixed(2)}° N, ${Number(siteMeta.longitude_approx).toFixed(2)}° E`
                : '—'
            }
          />
          <DetailRow
            label="Nominal annual flux"
            value={overviewRow?.flux != null ? `${fmtCompact(overviewRow.flux, 1)} particles/s` : '—'}
          />
          <DetailRow
            label="Simulated discharge"
            value={overviewRow?.discharge != null ? `${fmtCompact(overviewRow.discharge, 1)} m³/s` : '—'}
          />
          <DetailRow
            label="Annual rainfall (NASA POWER)"
            value={overviewRow?.rainfall != null ? `${fmtCompact(overviewRow.rainfall, 1)} mm` : '—'}
          />
          <DetailRow label="Target status" value="Synthetic simulation (not measured)" />
        </div>

        {annualSeries.length > 0 && (
          <div className="jd-mini-trend">
            <div className="jd-mini-trend-label">Annual simulated trajectory ({annualSeries[0]?.year}–{annualSeries.at(-1)?.year})</div>
            <TrendLineChart
              data={annualSeries}
              xKey="year"
              yKey="concentration"
              seriesName="Annual simulated mean"
              height={138}
              xFormatter={(v) => String(v)}
            />
          </div>
        )}

        <div className="jd-btnrow jd-mt-12">
          <button type="button" className="jd-btn" onClick={() => navigate('/explain')}>
            Explore explanation
          </button>
          <button type="button" className="jd-btn jd-btn-secondary" onClick={() => navigate('/reports')}>
            View report
          </button>
        </div>
      </div>
    </Card>
  )
}
