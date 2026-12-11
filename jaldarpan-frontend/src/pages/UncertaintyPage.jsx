import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, Play, Ruler, ShieldCheck } from 'lucide-react'
import { apiRequest, endpoints } from '../api.js'
import { useApi } from '../hooks/useApi.js'
import { PageHeading, SharedFilters } from '../components/Layout.jsx'
import {
  Badge,
  Card,
  DataGate,
  DetailRow,
  EmptyState,
  ErrorState,
  ExplainBox,
  KpiCard,
  LoadingState,
} from '../components/Ui.jsx'
import { HorizontalBarList, TrendLineChart } from '../components/Charts.jsx'
import { filterRowsBySeason, fmt, fmtInt, fmtPct, isOfflineError } from '../utils/format.js'

const AUDIT_FEATURES = [
  { key: 'discharge_m3_s', label: 'River discharge' },
  { key: 'flow_velocity_m_s', label: 'Flow velocity (scaled with discharge)' },
  { key: 'rainfall_mm', label: 'Rainfall total' },
  { key: 'untreated_sewage_mld', label: 'Untreated sewage' },
  { key: 'industrial_discharge_mld', label: 'Industrial discharge' },
  { key: 'population_density_km2', label: 'Population density' },
]

export function UncertaintyPage({
  meta,
  siteId,
  setSiteId,
  year,
  setYear,
  season,
  setSeason,
  scenarioDraft,
  setScenarioDraft,
}) {
  const metricsState = useApi(endpoints.metrics())
  const evalState = useApi(endpoints.evaluation())
  const historyState = useApi(siteId ? endpoints.history(siteId, year) : '', [siteId, year])

  const seasonalHistory = useMemo(
    () => filterRowsBySeason(historyState.data?.rows || [], season),
    [historyState.data, season],
  )

  const selectedWeek = useMemo(() => {
    if (scenarioDraft.week && seasonalHistory.some((r) => r.week_start === scenarioDraft.week)) {
      return scenarioDraft.week
    }
    return seasonalHistory[0]?.week_start || ''
  }, [scenarioDraft.week, seasonalHistory])

  const [auditResult, setAuditResult] = useState(null)
  const [auditBusy, setAuditBusy] = useState(false)
  const [auditError, setAuditError] = useState('')
  const [auditOffline, setAuditOffline] = useState(false)

  const runAudit = async (event) => {
    if (event) event.preventDefault()
    if (!siteId || !selectedWeek) return
    setAuditBusy(true)
    setAuditError('')
    setAuditOffline(false)
    try {
      const data = await apiRequest(endpoints.scenario(), {
        method: 'POST',
        body: JSON.stringify({
          site_id: siteId,
          week_start: selectedWeek,
          rainfall_change: Number(scenarioDraft.rainfall_change || 0),
          discharge_change: Number(scenarioDraft.discharge_change || 0),
          sewage_change: Number(scenarioDraft.sewage_change || 0),
          industry_change: Number(scenarioDraft.industry_change || 0),
        }),
      })
      setAuditResult(data)
    } catch (err) {
      setAuditError(err?.message || 'Extrapolation audit request failed')
      setAuditOffline(isOfflineError(err))
    } finally {
      setAuditBusy(false)
    }
  }

  useEffect(() => {
    if (!siteId || !selectedWeek) return
    runAudit()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siteId, selectedWeek])

  const selectedSite = (meta?.sites || []).find((s) => s.site_id === siteId)

  const { siteEvalRows, locationCoverage, seasonCoverage } = useMemo(() => {
    const all = evalState.data || []
    const forSite = filterRowsBySeason(
      all.filter((r) => r.site_id === siteId),
      season,
    )

    const byLoc = {}
    const bySeason = {}

    for (const r of all) {
      const lo = Number(r.lower)
      const hi = Number(r.upper)
      const target = Number(r.simulated_target)
      const covered = Number.isFinite(lo) && Number.isFinite(hi) && target >= lo && target <= hi
      const width = Number.isFinite(lo) && Number.isFinite(hi) ? hi - lo : 0

      if (!byLoc[r.location]) byLoc[r.location] = { location: r.location, n: 0, covered: 0, widthSum: 0 }
      byLoc[r.location].n += 1
      byLoc[r.location].covered += covered ? 1 : 0
      byLoc[r.location].widthSum += width

      if (!bySeason[r.season]) bySeason[r.season] = { season: r.season, n: 0, covered: 0 }
      bySeason[r.season].n += 1
      bySeason[r.season].covered += covered ? 1 : 0
    }

    const locArr = Object.values(byLoc)
      .map((item) => ({
        location: item.location,
        n: item.n,
        coveragePct: item.n ? (100 * item.covered) / item.n : 0,
        meanWidth: item.n ? item.widthSum / item.n : 0,
      }))
      .sort((a, b) => a.location.localeCompare(b.location))

    const seasonOrder = ['Winter', 'Pre-monsoon', 'Monsoon', 'Post-monsoon']
    const seasArr = seasonOrder
      .filter((s) => bySeason[s])
      .map((s) => ({
        season: s,
        n: bySeason[s].n,
        coveragePct: bySeason[s].n ? (100 * bySeason[s].covered) / bySeason[s].n : 0,
      }))

    return { siteEvalRows: forSite, locationCoverage: locArr, seasonCoverage: seasArr }
  }, [evalState.data, siteId, season])

  const unc = metricsState.data?.uncertainty
  const controls = meta?.controls || {}

  return (
    <div className="jd-page">
      <PageHeading
        title="Uncertainty & extrapolation"
        subtitle="Review calibrated residual prediction intervals, empirical held-out coverage (2024–2025), and scenario out-of-range checks."
        scope={
          unc?.method
            ? `${unc.method}. ${metricsState.data?.scope || ''}`
            : meta?.scope
        }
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

      <DataGate state={metricsState} emptyMessage="Uncertainty metadata unavailable.">
        {() => (
          <div className="jd-grid jd-four">
            <KpiCard
              label="Nominal interval level"
              value={unc?.nominal_level != null ? fmtPct(unc.nominal_level * 100, 0) : '—'}
              unit="Residual quantile target"
              icon={ShieldCheck}
            />
            <KpiCard
              label="Calibration half-width"
              value={unc?.half_width != null ? `±${fmt(unc.half_width, 3)}` : '—'}
              unit="particles/m³ (2023 calibration)"
              icon={Ruler}
            />
            <KpiCard
              label="Held-out test coverage"
              value={unc?.test_coverage != null ? fmtPct(unc.test_coverage * 100, 1) : '—'}
              unit="Empirical 2024–2025 coverage"
              icon={CheckCircle2}
            />
            <KpiCard
              label="Calibration rows"
              value={unc?.calibration_n != null ? fmtInt(unc.calibration_n) : '—'}
              unit="2023 synthetic target holdout"
              icon={AlertTriangle}
            />
          </div>
        )}
      </DataGate>

      <div className="jd-grid jd-two">
        <Card
          title="Held-out prediction intervals (2024–2025)"
          subtitle={`${selectedSite?.location || siteId} · ${season} · model prediction with nominal 90% band vs simulated target`}
        >
          <DataGate state={evalState} emptyMessage="Held-out interval data unavailable.">
            {() =>
              siteEvalRows.length ? (
                <TrendLineChart
                  data={siteEvalRows}
                  xKey="week_start"
                  yKey="prediction"
                  seriesName="Model prediction"
                  secondaryKey="simulated_target"
                  secondaryName="Simulated target"
                  secondaryColor="#2276b6"
                  bandLowerKey="lower"
                  bandUpperKey="upper"
                  height={255}
                />
              ) : (
                <EmptyState message="No held-out 2024–2025 rows match this location and season." />
              )
            }
          </DataGate>
        </Card>

        <Card
          title="Location-wise held-out coverage & width"
          subtitle="Empirical % of 2024–2025 simulated targets inside [lower, upper]"
        >
          <DataGate state={evalState} emptyMessage="Coverage data unavailable.">
            {() => (
              <>
                <HorizontalBarList
                  items={locationCoverage.map((item) => ({
                    key: item.location,
                    label: `${item.location} (w=${fmt(item.meanWidth, 2)})`,
                    value: item.coveragePct,
                    color: item.location === selectedSite?.location ? '#078b8b' : '#7b6ba6',
                  }))}
                  digits={1}
                  unit="%"
                  maxOverride={100}
                />
                <p className="jd-smallnote">
                  Width w = mean(upper − lower) in particles/m³. Lower bounds are truncated at 0 particles/m³.
                </p>
              </>
            )}
          </DataGate>
        </Card>

        <Card
          title="Season-wise held-out coverage"
          subtitle="Empirical 2024–2025 interval coverage across seasons (target nominal 90%)"
        >
          <DataGate state={evalState} emptyMessage="Seasonal coverage unavailable.">
            {() => (
              <HorizontalBarList
                items={seasonCoverage.map((item) => ({
                  key: item.season,
                  label: `${item.season} (n=${item.n})`,
                  value: item.coveragePct,
                  color: item.season === season ? '#078b8b' : '#2276b6',
                }))}
                digits={1}
                unit="%"
                maxOverride={100}
              />
            )}
          </DataGate>
        </Card>

        <Card
          title="Scenario extrapolation audit"
          subtitle={`Check whether modified scenario inputs leave the 2016–2022 training range (${selectedSite?.location || siteId})`}
        >
          <form onSubmit={runAudit} className="jd-audit-form">
            <div className="jd-audit-controls">
              <div className="jd-field">
                <label htmlFor="jd-audit-week">Week ({year})</label>
                <select
                  id="jd-audit-week"
                  value={selectedWeek}
                  disabled={!seasonalHistory.length}
                  onChange={(e) => setScenarioDraft((prev) => ({ ...prev, week: e.target.value }))}
                >
                  {seasonalHistory.map((r) => (
                    <option key={r.week_start} value={r.week_start}>
                      {r.week_start}
                    </option>
                  ))}
                </select>
              </div>
              {['discharge_change', 'sewage_change', 'rainfall_change', 'industry_change'].map((key) => {
                const spec = controls[key]
                if (!spec) return null
                return (
                  <div className="jd-field" key={key}>
                    <label htmlFor={`jd-audit-${key}`}>
                      {spec.label} ({scenarioDraft[key] > 0 ? '+' : ''}
                      {scenarioDraft[key]}%)
                    </label>
                    <input
                      id={`jd-audit-${key}`}
                      type="range"
                      min={spec.min}
                      max={spec.max}
                      step={5}
                      value={scenarioDraft[key]}
                      onChange={(e) =>
                        setScenarioDraft((prev) => ({ ...prev, [key]: Number(e.target.value) }))
                      }
                    />
                  </div>
                )
              })}
            </div>

            <div className="jd-btnrow jd-mt-8">
              <button type="submit" className="jd-btn jd-btn-sm" disabled={auditBusy || !selectedWeek}>
                <Play size={13} /> {auditBusy ? 'Auditing...' : 'Run extrapolation audit'}
              </button>
            </div>
          </form>

          {auditBusy && !auditResult ? (
            <LoadingState label="Checking training ranges via /api/scenario..." />
          ) : auditError ? (
            <ErrorState error={auditError} offline={auditOffline} onRetry={runAudit} />
          ) : auditResult ? (
            <div className="jd-mt-12">
              <div className="jd-detail-list">
                <DetailRow
                  label="Scenario estimate & nominal interval"
                  value={`${fmt(auditResult.scenario, 3)} (${fmt(auditResult.interval?.[0], 3)} – ${fmt(
                    auditResult.interval?.[1],
                    3,
                  )} particles/m³)`}
                />
                {AUDIT_FEATURES.map((f) => {
                  const flagged = (auditResult.outside_training_range || []).includes(f.key)
                  return (
                    <DetailRow
                      key={f.key}
                      label={f.label}
                      value={
                        flagged ? (
                          <Badge tone="high">Outside fitting range</Badge>
                        ) : (
                          <Badge tone="observed">Within fitting range</Badge>
                        )
                      }
                    />
                  )
                })}
                {(auditResult.outside_training_range || [])
                  .filter((k) => !AUDIT_FEATURES.some((f) => f.key === k))
                  .map((extraKey) => (
                    <DetailRow
                      key={extraKey}
                      label={extraKey.replaceAll('_', ' ')}
                      value={<Badge tone="high">Outside fitting range</Badge>}
                    />
                  ))}
              </div>
              {auditResult.interval_note && (
                <ExplainBox tone={auditResult.outside_training_range?.length ? 'warn' : 'info'}>
                  {auditResult.interval_note}
                </ExplainBox>
              )}
            </div>
          ) : null}
        </Card>
      </div>

      <Card
        title="Interval methodology & regulatory-threshold disclaimer"
        subtitle="Why fixed Low / Moderate / High regulatory risk bands are not displayed"
      >
        <ExplainBox>
          <strong>Calibration method:</strong> {unc?.method || 'Residual quantile calibration on 2023 synthetic targets.'}{' '}
          Because hydrological and synthetic water-quality series exhibit temporal autocorrelation and scenario
          perturbations may shift covariate distributions, these nominal intervals do not guarantee real-world
          coverage. Furthermore, <strong>no statutory or health-risk thresholds exist</strong> in the backend for
          riverine microplastic concentrations; any comparative grouping elsewhere in the dashboard reflects relative
          within-year basin tertiles only.
        </ExplainBox>
      </Card>
    </div>
  )
}
