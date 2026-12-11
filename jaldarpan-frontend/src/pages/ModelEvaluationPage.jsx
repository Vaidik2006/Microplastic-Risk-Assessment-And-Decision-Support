import { useMemo, useState } from 'react'
import { Award, CheckCircle2, Layers, TrendingDown } from 'lucide-react'
import { endpoints, getDownloadUrl } from '../api.js'
import { useApi } from '../hooks/useApi.js'
import { PageHeading, SharedFilters } from '../components/Layout.jsx'
import {
  Badge,
  Card,
  DataGate,
  DownloadButton,
  EmptyState,
  KpiCard,
  Legend,
  UnavailableState,
} from '../components/Ui.jsx'
import {
  DiagnosticScatterChart,
  HorizontalBarList,
  TrendLineChart,
} from '../components/Charts.jsx'
import { filterRowsBySeason, fmt, fmtInt } from '../utils/format.js'

const METRIC_SPECS = {
  r2: { label: 'R² (higher is better)', field: 'r2', max: 1 },
  rmse: { label: 'RMSE (particles/m³, lower is better)', field: 'rmse', max: null },
  mae: { label: 'MAE (particles/m³, lower is better)', field: 'mae', max: null },
}

export function ModelEvaluationPage({ meta, siteId, setSiteId, year, setYear, season, setSeason }) {
  const metricsState = useApi(endpoints.metrics())
  const evalState = useApi(endpoints.evaluation())

  const [metricKey, setMetricKey] = useState('r2')
  const [evalScope, setEvalScope] = useState('all')
  const [trialModel, setTrialModel] = useState('CatBoost')

  const selectedSite = useMemo(
    () => (meta?.sites || []).find((s) => s.site_id === siteId),
    [meta, siteId],
  )

  const filteredEval = useMemo(() => {
    const rows = evalState.data || []
    let out = rows
    if (evalScope === 'site' && siteId) {
      out = out.filter((r) => r.site_id === siteId)
    }
    if (season !== 'All seasons') {
      out = filterRowsBySeason(out, season)
    }
    return out
  }, [evalState.data, evalScope, siteId, season])

  return (
    <div className="jd-page">
      <PageHeading
        title="ML model evaluation"
        subtitle="Compare chronological validation metrics, held-out 2024–2025 residuals, ablation, and hyperparameter trials."
        scope={metricsState.data?.scope || meta?.scope}
        filters={
          <SharedFilters
            meta={meta}
            year={year}
            setYear={setYear}
            season={season}
            setSeason={setSeason}
            siteId={siteId}
            setSiteId={setSiteId}
            showYear={false}
            extra={
              <DownloadButton href={getDownloadUrl('evaluation')}>Evaluation CSV</DownloadButton>
            }
          />
        }
      />

      <DataGate state={metricsState} emptyMessage="Model evaluation metrics are unavailable.">
        {(data) => {
          const selected = data.selected
          const testMetrics = data.metrics?.[selected]?.test
          const modelNames = Object.keys(data.metrics || {})
          const validTrialModel = data.metrics?.[trialModel]?.trials?.length
            ? trialModel
            : modelNames.find((m) => data.metrics[m]?.trials?.length) || selected

          const sortedModels = [...modelNames].sort(
            (a, b) =>
              (data.metrics[a]?.validation?.rmse ?? Infinity) -
              (data.metrics[b]?.validation?.rmse ?? Infinity),
          )

          const metricBars = sortedModels.map((name) => ({
            key: name,
            label: name,
            value: data.metrics[name]?.validation?.[metricKey] ?? 0,
            color: name === selected ? '#078b8b' : '#789caf',
          }))

          const rollingYears = data.rolling_years || []
          const allStudyYears = meta?.years || [2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025]
          const selectedRolling = data.metrics?.[selected]?.rolling || []
          const trials = data.metrics?.[validTrialModel]?.trials || []

          let bestSoFar = Infinity
          const trialCurve = trials.map((t, idx) => {
            bestSoFar = Math.min(bestSoFar, Number(t.mean_rmse))
            return {
              trial: `Trial ${idx + 1}`,
              mean_rmse: Number(t.mean_rmse),
              best_rmse: bestSoFar,
            }
          })

          const ablationItems = data.ablation
            ? [
                {
                  key: 'with_wq',
                  label: `${data.ablation.model} (with water quality)`,
                  value: data.ablation.with_water_quality?.rmse ?? 0,
                  color: '#078b8b',
                },
                {
                  key: 'without_wq',
                  label: `${data.ablation.model} (without water quality)`,
                  value: data.ablation.without_water_quality?.rmse ?? 0,
                  color: '#2276b6',
                },
              ]
            : []

          return (
            <>
              <div className="jd-grid jd-four">
                <KpiCard
                  label="Selected model"
                  value={selected || '—'}
                  unit={`Validation RMSE leader (${data.periods?.validation?.join('–') || '2022'})`}
                  icon={Award}
                />
                <KpiCard
                  label="Held-out test R²"
                  value={testMetrics ? fmt(testMetrics.r2, 3) : '—'}
                  unit={`Simulator fidelity · ${data.periods?.test?.join('–') || '2024–2025'}`}
                  icon={CheckCircle2}
                />
                <KpiCard
                  label="Held-out test RMSE"
                  value={testMetrics ? fmt(testMetrics.rmse, 3) : '—'}
                  unit="particles/m³ · lower is better"
                  icon={TrendingDown}
                />
                <KpiCard
                  label="Held-out test MAE"
                  value={testMetrics ? fmt(testMetrics.mae, 3) : '—'}
                  unit={`${fmtInt(data.counts?.test)} held-out rows`}
                  icon={Layers}
                />
              </div>

              <div className="jd-grid jd-two">
                <Card
                  title="Model comparison leaderboard"
                  subtitle={`Chronological validation (${data.periods?.validation?.join('–')}) · ${fmtInt(data.counts?.validation)} rows`}
                >
                  <div className="jd-tablewrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Candidate model</th>
                          <th className="jd-numcell">Val R² ↑</th>
                          <th className="jd-numcell">Val RMSE ↓</th>
                          <th className="jd-numcell">Val MAE ↓</th>
                        </tr>
                      </thead>
                      <tbody>
                        {sortedModels.map((name) => {
                          const v = data.metrics[name]?.validation || {}
                          const isSelected = name === selected
                          return (
                            <tr key={name} className={isSelected ? 'jd-bestrow' : ''}>
                              <td>
                                <span>{name}</span>{' '}
                                {isSelected && <Badge tone="observed">Selected</Badge>}
                              </td>
                              <td className="jd-numcell">{fmt(v.r2, 3)}</td>
                              <td className="jd-numcell">{fmt(v.rmse, 3)}</td>
                              <td className="jd-numcell">{fmt(v.mae, 3)}</td>
                            </tr>
                          )
                        })}
                        {testMetrics && (
                          <tr className="jd-testrow">
                            <td>
                              {selected} <Badge tone="modelled">Held-out 2024–2025 test</Badge>
                            </td>
                            <td className="jd-numcell">{fmt(testMetrics.r2, 3)}</td>
                            <td className="jd-numcell">{fmt(testMetrics.rmse, 3)}</td>
                            <td className="jd-numcell">{fmt(testMetrics.mae, 3)}</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  <p className="jd-smallnote">
                    Train: {data.periods?.train?.join('–')} ({fmtInt(data.counts?.train)}) · Validation:{' '}
                    {data.periods?.validation?.join('–')} ({fmtInt(data.counts?.validation)}) · Calibration:{' '}
                    {data.periods?.calibration?.join('–')} ({fmtInt(data.counts?.calibration)}) · Test:{' '}
                    {data.periods?.test?.join('–')} ({fmtInt(data.counts?.test)}).
                  </p>
                </Card>

                <Card
                  title="Validation metric comparison"
                  subtitle={METRIC_SPECS[metricKey].label}
                  action={
                    <select
                      aria-label="Select evaluation metric"
                      value={metricKey}
                      onChange={(e) => setMetricKey(e.target.value)}
                    >
                      <option value="r2">R²</option>
                      <option value="rmse">RMSE</option>
                      <option value="mae">MAE</option>
                    </select>
                  }
                >
                  <HorizontalBarList
                    items={metricBars}
                    digits={3}
                    maxOverride={METRIC_SPECS[metricKey].max}
                  />
                </Card>

                <Card
                  title="Actual vs predicted (held-out test)"
                  subtitle={`Simulated target vs ${selected} prediction · 2024–2025 (${filteredEval.length} rows)`}
                  action={
                    <select
                      aria-label="Filter scatter scope"
                      value={evalScope}
                      onChange={(e) => setEvalScope(e.target.value)}
                    >
                      <option value="all">All 8 locations</option>
                      <option value="site">{selectedSite?.location || 'Selected location'} only</option>
                    </select>
                  }
                >
                  <DataGate state={evalState} emptyMessage="Held-out predictions unavailable.">
                    {() => (
                      <DiagnosticScatterChart
                        data={filteredEval}
                        xKey="simulated_target"
                        yKey="prediction"
                        xLabel="Simulated target (particles/m³)"
                        yLabel="Model prediction"
                        mode="parity"
                      />
                    )}
                  </DataGate>
                </Card>

                <Card
                  title="Residual diagnostics"
                  subtitle={`Held-out residuals (target − prediction) around zero · ${season}`}
                >
                  <DataGate state={evalState} emptyMessage="Held-out residuals unavailable.">
                    {() => (
                      <DiagnosticScatterChart
                        data={filteredEval}
                        xKey="prediction"
                        yKey="residual"
                        xLabel="Predicted concentration (particles/m³)"
                        yLabel="Residual"
                        mode="residual"
                      />
                    )}
                  </DataGate>
                </Card>

                <Card
                  title="Location-wise held-out test RMSE"
                  subtitle="Temporal 2024–2025 test error by study location (particles/m³)"
                  action={<Badge tone="neutral">Temporal holdout</Badge>}
                >
                  <HorizontalBarList
                    items={(data.groups?.location || []).map((g) => ({
                      key: g.location,
                      label: g.location,
                      value: g.rmse,
                      color: g.location === selectedSite?.location ? '#078b8b' : '#2276b6',
                    }))}
                    digits={3}
                  />
                  <p className="jd-smallnote">
                    Note: These are temporal held-out errors (2024–2025), not Leave-One-Site-Out (LOSO) spatial holdouts.
                  </p>
                </Card>

                <Card
                  title="Season-wise held-out test RMSE"
                  subtitle="Temporal 2024–2025 test error by season (particles/m³)"
                >
                  <HorizontalBarList
                    items={(data.groups?.season || []).map((g) => ({
                      key: g.season,
                      label: `${g.season} (n=${g.n})`,
                      value: g.rmse,
                      color: g.season === season ? '#078b8b' : '#2276b6',
                    }))}
                    digits={3}
                  />
                </Card>

                <Card
                  title="Water-quality feature ablation"
                  subtitle="Validation RMSE comparing full feature set vs dropping water-quality inputs"
                >
                  {ablationItems.length ? (
                    <>
                      <HorizontalBarList items={ablationItems} digits={4} unit="RMSE" />
                      <p className="jd-smallnote">
                        With WQ: R² {fmt(data.ablation.with_water_quality?.r2, 4)}, MAE{' '}
                        {fmt(data.ablation.with_water_quality?.mae, 4)} · Without WQ: R²{' '}
                        {fmt(data.ablation.without_water_quality?.r2, 4)}, MAE{' '}
                        {fmt(data.ablation.without_water_quality?.mae, 4)}.
                      </p>
                    </>
                  ) : (
                    <UnavailableState
                      title="Ablation metrics unavailable"
                      description="The /api/metrics endpoint did not return ablation results."
                    />
                  )}
                </Card>

                <Card
                  title="Optuna hyperparameter trials"
                  subtitle={`${data.optuna_trials_per_model || trials.length} recorded trials · mean rolling RMSE`}
                  action={
                    <select
                      aria-label="Select model for Optuna trials"
                      value={validTrialModel}
                      onChange={(e) => setTrialModel(e.target.value)}
                    >
                      {modelNames
                        .filter((m) => data.metrics[m]?.trials?.length)
                        .map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                    </select>
                  }
                >
                  {trialCurve.length ? (
                    <TrendLineChart
                      data={trialCurve}
                      xKey="trial"
                      yKey="best_rmse"
                      secondaryKey="mean_rmse"
                      seriesName="Best RMSE so far"
                      secondaryName="Trial RMSE"
                      yLabel="RMSE"
                      height={200}
                      xFormatter={(v) => v}
                    />
                  ) : (
                    <EmptyState message="No hyperparameter trials recorded for this model." />
                  )}
                </Card>

                <Card
                  title="Rolling temporal validation"
                  subtitle={`Expanding-window folds (${rollingYears.join(', ')}) for ${selected}`}
                >
                  {selectedRolling.length ? (
                    <>
                      <div className="jd-rolling-list">
                        {selectedRolling.map((fold, idx) => (
                          <div key={fold.year} className="jd-rolling-row">
                            <span className="jd-sub">Fold {idx + 1}</span>
                            <div className="jd-rolling-bars">
                              {allStudyYears.map((y) => {
                                const role =
                                  y < fold.year
                                    ? 'train'
                                    : y === fold.year
                                      ? 'val'
                                      : 'unused'
                                return (
                                  <span
                                    key={y}
                                    className={`jd-roll-cell is-${role}`}
                                    title={`${y}: ${role}`}
                                  >
                                    {String(y).slice(2)}
                                  </span>
                                )
                              })}
                            </div>
                            <span className="jd-rolling-metric">
                              RMSE {fmt(fold.rmse, 3)} · R² {fmt(fold.r2, 3)}
                            </span>
                          </div>
                        ))}
                      </div>
                      <Legend
                        items={[
                          { color: '#8ebdbf', label: 'Expanding train window' },
                          { color: '#cc9850', label: 'Rolling validation year' },
                          { color: '#edf2f5', label: 'Held out / later years' },
                        ]}
                      />
                    </>
                  ) : (
                    <EmptyState message="Rolling validation folds unavailable." />
                  )}
                </Card>

                <Card
                  title="Random seed sensitivity & unavailable checks"
                  subtitle="Held-out test metrics across random seeds (CatBoost)"
                >
                  {data.seed_sensitivity?.length ? (
                    <div className="jd-tablewrap">
                      <table>
                        <thead>
                          <tr>
                            <th>Seed</th>
                            <th className="jd-numcell">Test R²</th>
                            <th className="jd-numcell">Test RMSE</th>
                            <th className="jd-numcell">Test MAE</th>
                            <th className="jd-numcell">Mean target</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.seed_sensitivity.map((s) => (
                            <tr key={s.seed}>
                              <td>Seed {s.seed}</td>
                              <td className="jd-numcell">{fmt(s.r2, 4)}</td>
                              <td className="jd-numcell">{fmt(s.rmse, 4)}</td>
                              <td className="jd-numcell">{fmt(s.mae, 4)}</td>
                              <td className="jd-numcell">{fmt(s.mean_target, 3)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : null}

                  <div className="jd-mt-12">
                    <UnavailableState
                      title="LOSO spatial holdout & target-transform comparisons"
                      description="Leave-One-Site-Out (LOSO) spatial folds, hydrology/anthropogenic feature ablations, and raw-vs-log target comparisons are not exposed by /api/metrics."
                    />
                  </div>
                </Card>
              </div>

              <Card
                title="Held-out test predictions & residuals"
                subtitle={`Showing ${Math.min(120, filteredEval.length)} of ${filteredEval.length} rows (${
                  evalScope === 'site' ? selectedSite?.location : 'all locations'
                } · ${season} · 2024–2025)`}
              >
                <DataGate state={evalState} emptyMessage="No held-out prediction rows returned.">
                  {() =>
                    filteredEval.length ? (
                      <div className="jd-tablewrap jd-table-tall">
                        <table>
                          <thead>
                            <tr>
                              <th>Location</th>
                              <th>Week start</th>
                              <th>Season</th>
                              <th className="jd-numcell">Simulated target</th>
                              <th className="jd-numcell">Prediction</th>
                              <th className="jd-numcell">Residual</th>
                              <th className="jd-numcell">Nominal interval</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredEval.slice(0, 120).map((row, idx) => (
                              <tr key={`${row.site_id}-${row.week_start}-${idx}`}>
                                <td>{row.location}</td>
                                <td>{row.week_start}</td>
                                <td>{row.season}</td>
                                <td className="jd-numcell">{fmt(row.simulated_target, 3)}</td>
                                <td className="jd-numcell">{fmt(row.prediction, 3)}</td>
                                <td className="jd-numcell">{fmt(row.residual, 3)}</td>
                                <td className="jd-numcell">
                                  {fmt(row.lower, 2)} – {fmt(row.upper, 2)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <EmptyState message="No held-out evaluation rows match the current filter." />
                    )
                  }
                </DataGate>
              </Card>
            </>
          )
        }}
      </DataGate>
    </div>
  )
}
