import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, FileText, Play, RotateCcw } from 'lucide-react'
import { apiRequest, endpoints } from '../api.js'
import { useApi } from '../hooks/useApi.js'
import { PageHeading, SharedFilters } from '../components/Layout.jsx'
import {
  Badge,
  Card,
  DetailRow,
  EmptyState,
  ErrorState,
  ExplainBox,
  KpiCard,
  LoadingState,
  UnavailableState,
} from '../components/Ui.jsx'
import { HorizontalBarList } from '../components/Charts.jsx'
import { filterRowsBySeason, fmt, fmtCompact, fmtPct, fmtSigned, isOfflineError } from '../utils/format.js'

const CONTROL_KEYS = [
  { key: 'sewage_change', fallbackLabel: 'Untreated sewage' },
  { key: 'industry_change', fallbackLabel: 'Industrial discharge' },
  { key: 'discharge_change', fallbackLabel: 'River discharge' },
  { key: 'rainfall_change', fallbackLabel: 'Rainfall' },
]

export function ScenarioSimulatorPage({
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
  const navigate = useNavigate()
  const historyState = useApi(siteId ? endpoints.history(siteId, year) : '', [siteId, year])

  const seasonalRows = useMemo(
    () => filterRowsBySeason(historyState.data?.rows || [], season),
    [historyState.data, season],
  )

  const selectedWeek = useMemo(() => {
    if (scenarioDraft.week && seasonalRows.some((r) => r.week_start === scenarioDraft.week)) {
      return scenarioDraft.week
    }
    return seasonalRows[0]?.week_start || ''
  }, [scenarioDraft.week, seasonalRows])

  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [offline, setOffline] = useState(false)
  const [dirty, setDirty] = useState(false)

  useEffect(() => {
    setResult(null)
    setError('')
    setOffline(false)
    setDirty(false)
  }, [siteId, year])

  const controls = meta?.controls || {}
  const controlsReady = CONTROL_KEYS.every(
    ({ key }) => Number.isFinite(controls[key]?.min) && Number.isFinite(controls[key]?.max),
  )

  const updateControl = (key, value) => {
    setScenarioDraft((prev) => ({ ...prev, [key]: Number(value) }))
    setDirty(true)
  }

  const resetControls = () => {
    setScenarioDraft((prev) => ({
      ...prev,
      rainfall_change: 0,
      discharge_change: 0,
      sewage_change: 0,
      industry_change: 0,
    }))
    setResult(null)
    setError('')
    setOffline(false)
    setDirty(false)
  }

  const runScenario = async (event) => {
    if (event) event.preventDefault()
    if (!siteId || !selectedWeek) return
    setBusy(true)
    setError('')
    setOffline(false)
    try {
      const payload = {
        site_id: siteId,
        week_start: selectedWeek,
        rainfall_change: Number(scenarioDraft.rainfall_change || 0),
        discharge_change: Number(scenarioDraft.discharge_change || 0),
        sewage_change: Number(scenarioDraft.sewage_change || 0),
        industry_change: Number(scenarioDraft.industry_change || 0),
      }
      const data = await apiRequest(endpoints.scenario(), {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      setScenarioDraft((prev) => ({ ...prev, week: selectedWeek }))
      setResult(data)
      setDirty(false)
    } catch (err) {
      setError(err?.message || 'Scenario request failed')
      setOffline(isOfflineError(err))
    } finally {
      setBusy(false)
    }
  }

  const selectedSite = (meta?.sites || []).find((s) => s.site_id === siteId)

  return (
    <div className="jd-page">
      <PageHeading
        title="What-if scenario simulator"
        subtitle="Evaluate conditional model sensitivity to hypothetical input perturbations via the backend model—not causal intervention forecasts."
        scope={
          result?.scope ||
          meta?.scope ||
          'Changes are evaluated by the trained backend model with other inputs held fixed (flow velocity scales with discharge^0.22).'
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

      <div className="jd-grid jd-split">
        <Card
          title="Scenario configuration"
          subtitle="Select a baseline historical week and adjust percentage input perturbations"
          action={dirty && result ? <Badge tone="moderate">Inputs modified · re-run</Badge> : null}
        >
          <form onSubmit={runScenario} className="jd-form">
            <div className="jd-field">
              <label htmlFor="jd-scenario-week">Baseline historical week ({year} · {season})</label>
              <select
                id="jd-scenario-week"
                value={selectedWeek}
                disabled={historyState.loading || !seasonalRows.length}
                onChange={(e) => {
                  setScenarioDraft((prev) => ({ ...prev, week: e.target.value }))
                  setResult(null)
                  setDirty(false)
                }}
              >
                {seasonalRows.length ? (
                  seasonalRows.map((row) => (
                    <option key={row.week_start} value={row.week_start}>
                      {row.week_start} to {row.week_end}
                    </option>
                  ))
                ) : (
                  <option value="">No weeks available</option>
                )}
              </select>
            </div>

            {historyState.loading && !historyState.data && (
              <LoadingState label="Loading weekly baseline records..." />
            )}
            {historyState.error && (
              <ErrorState
                error={historyState.error}
                offline={historyState.offline}
                onRetry={historyState.retry}
              />
            )}

            {!controlsReady ? (
              <UnavailableState
                title="Scenario slider bounds unavailable"
                description="Waiting for /api/meta control specifications from the backend."
              />
            ) : (
              CONTROL_KEYS.map(({ key, fallbackLabel }) => {
                const spec = controls[key]
                const val = Number(scenarioDraft[key] || 0)
                return (
                  <div className="jd-range-row" key={key}>
                    <label htmlFor={`jd-ctrl-${key}`}>
                      <span>{spec.label || fallbackLabel}</span>
                      <b>{val > 0 ? `+${val}%` : `${val}%`}</b>
                    </label>
                    <input
                      id={`jd-ctrl-${key}`}
                      type="range"
                      min={spec.min}
                      max={spec.max}
                      step={5}
                      value={val}
                      onChange={(e) => updateControl(key, e.target.value)}
                    />
                    <div className="jd-rangeends">
                      <span>{spec.min}%</span>
                      <span>0%</span>
                      <span>+{spec.max}%</span>
                    </div>
                  </div>
                )
              })
            )}

            <div className="jd-btnrow jd-mt-12">
              <button
                type="submit"
                className="jd-btn"
                disabled={busy || !selectedWeek || !controlsReady}
              >
                <Play size={14} />
                <span>{busy ? 'Running backend model...' : 'Run scenario'}</span>
              </button>
              <button
                type="button"
                className="jd-btn jd-btn-secondary"
                onClick={resetControls}
                disabled={busy}
              >
                <RotateCcw size={14} /> Reset to baseline
              </button>
              {result && (
                <button
                  type="button"
                  className="jd-btn jd-btn-secondary"
                  onClick={() => navigate('/reports')}
                >
                  <FileText size={14} /> Open in Report
                </button>
              )}
            </div>

            {error && <ErrorState error={error} offline={offline} onRetry={runScenario} />}
          </form>
        </Card>

        <Card
          title="Scenario outcome"
          subtitle={
            result
              ? `${result.location} · week starting ${result.week_start} · backend model output`
              : `${selectedSite?.location || 'Selected location'} · awaiting backend inference`
          }
          action={result ? <Badge tone="modelled">Live model response</Badge> : null}
        >
          {busy ? (
            <LoadingState label="Running conditional scenario inference and SHAP attribution..." />
          ) : result ? (
            <div className="jd-scenario-out">
              <div className="jd-grid jd-two jd-compact-grid">
                <KpiCard
                  label="Baseline prediction"
                  value={fmt(result.baseline, 3)}
                  unit="particles/m³"
                />
                <KpiCard
                  label="Scenario prediction"
                  value={fmt(result.scenario, 3)}
                  unit="particles/m³"
                />
              </div>

              <div className="jd-detail-list">
                <DetailRow
                  label="Relative model change"
                  value={result.change_pct == null ? '—' : fmtPct(result.change_pct, 1, true)}
                />
                <DetailRow
                  label="Nominal 90% residual interval"
                  value={
                    Array.isArray(result.interval)
                      ? `${fmt(result.interval[0], 3)} – ${fmt(result.interval[1], 3)} particles/m³`
                      : '—'
                  }
                />
                <DetailRow
                  label="Baseline → Scenario flux"
                  value={`${fmtCompact(result.baseline_flux, 1)} → ${fmtCompact(result.flux, 1)} particles/s`}
                />
                <DetailRow
                  label="Historical simulated target"
                  value={`${fmt(result.simulated_target, 3)} particles/m³`}
                />
              </div>

              <div className="jd-mt-12">
                <HorizontalBarList
                  items={[
                    { key: 'base', label: 'Baseline prediction', value: result.baseline, color: '#7b92a3' },
                    { key: 'scen', label: 'Scenario prediction', value: result.scenario, color: '#078b8b' },
                  ]}
                  digits={3}
                  unit="particles/m³"
                />
              </div>

              {result.outside_training_range?.length > 0 ? (
                <div className="jd-warning-box jd-mt-12" role="alert">
                  <AlertTriangle size={15} />
                  <div>
                    <strong>Extrapolation warning:</strong> Modified inputs outside the fitting range:{' '}
                    {result.outside_training_range.join(', ')}. Scenario reliability is reduced.
                  </div>
                </div>
              ) : (
                <p className="jd-smallnote">
                  Extrapolation check: No individual feature exceeded its fitting range (joint combinations may still be unfamiliar).
                </p>
              )}

              {result.interval_note && <p className="jd-smallnote">{result.interval_note}</p>}
            </div>
          ) : (
            <EmptyState message="Adjust the sliders on the left and click 'Run scenario' to compute results from the backend model (no front-end approximation is used)." />
          )}
        </Card>
      </div>

      {result && (
        <div className="jd-grid jd-two">
          <Card
            title="Scenario SHAP contributions"
            subtitle="Top 10 local feature attributions for the modified scenario (not causal proof)"
          >
            <HorizontalBarList
              items={(result.contributions || []).slice(0, 10).map((c) => ({
                key: c.feature,
                label: c.label,
                value: c.shap,
                color: c.shap >= 0 ? '#cc5752' : '#28866b',
              }))}
              signed
              digits={4}
            />
          </Card>

          <Card
            title="Backend interpretation & grouped attributions"
            subtitle="Plain-language explanation returned by /api/scenario"
          >
            {result.groups?.length > 0 && (
              <div className="jd-detail-list jd-mb-12">
                {result.groups.map((g) => (
                  <DetailRow
                    key={g.group}
                    label={g.group}
                    value={`Net ${fmtSigned(g.net, 4)} (|Σ| ${fmt(g.absolute, 4)})`}
                  />
                ))}
              </div>
            )}
            <ExplainBox>
              {(result.interpretation || []).map((line, i) => (
                <p key={i} className="jd-body-copy">
                  {line}
                </p>
              ))}
            </ExplainBox>
          </Card>
        </div>
      )}
    </div>
  )
}
