import { useEffect, useMemo, useState } from 'react'
import { Download, FileDown, Printer, RefreshCw } from 'lucide-react'
import { apiRequest, downloadReportPdf, endpoints, getDownloadUrl } from '../api.js'
import { useApi } from '../hooks/useApi.js'
import { PageHeading, SharedFilters } from '../components/Layout.jsx'
import {
  Badge,
  Card,
  DataGate,
  DetailRow,
  DownloadButton,
  EmptyState,
  ErrorState,
  LoadingState,
} from '../components/Ui.jsx'
import { TrendLineChart } from '../components/Charts.jsx'
import {
  filterRowsBySeason,
  fmt,
  fmtCompact,
  fmtPct,
  fmtSigned,
  isOfflineError,
} from '../utils/format.js'

export function AssessmentReportPage({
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
  const overviewState = useApi(endpoints.overview(year), [year])
  const historyState = useApi(siteId ? endpoints.history(siteId, year) : '', [siteId, year])
  const metricsState = useApi(endpoints.metrics())

  const [reportScope, setReportScope] = useState('station')
  const [scenarioResult, setScenarioResult] = useState(null)
  const [scenarioBusy, setScenarioBusy] = useState(false)
  const [scenarioError, setScenarioError] = useState('')
  const [pdfBusy, setPdfBusy] = useState(false)
  const [pdfError, setPdfError] = useState('')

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

  const buildPayload = () => ({
    site_id: siteId,
    week_start: selectedWeek,
    rainfall_change: Number(scenarioDraft.rainfall_change || 0),
    discharge_change: Number(scenarioDraft.discharge_change || 0),
    sewage_change: Number(scenarioDraft.sewage_change || 0),
    industry_change: Number(scenarioDraft.industry_change || 0),
  })

  const refreshScenarioPreview = async () => {
    if (!siteId || !selectedWeek) return
    setScenarioBusy(true)
    setScenarioError('')
    try {
      const data = await apiRequest(endpoints.scenario(), {
        method: 'POST',
        body: JSON.stringify(buildPayload()),
      })
      setScenarioResult(data)
    } catch (err) {
      setScenarioError(
        isOfflineError(err)
          ? 'Backend is offline; scenario preview unavailable.'
          : err?.message || 'Unable to compute scenario preview.',
      )
    } finally {
      setScenarioBusy(false)
    }
  }

  useEffect(() => {
    if (!siteId || !selectedWeek) {
      setScenarioResult(null)
      return
    }
    refreshScenarioPreview()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siteId, selectedWeek])

  const handleDownloadPdf = async () => {
    if (!siteId || !selectedWeek) return
    setPdfBusy(true)
    setPdfError('')
    try {
      const blob = await downloadReportPdf(buildPayload())
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `JalDarpan_${siteId}_${selectedWeek}.pdf`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (err) {
      setPdfError(
        isOfflineError(err)
          ? 'Backend is offline; could not generate PDF report.'
          : err?.message || 'PDF generation failed.',
      )
    } finally {
      setPdfBusy(false)
    }
  }

  const selectedSite = (meta?.sites || []).find((s) => s.site_id === siteId)
  const overviewRows = overviewState.data || []
  const chosenOverview = overviewRows.find((r) => r.site_id === siteId)
  const selectedModel = metricsState.data?.selected
  const testMetrics = selectedModel ? metricsState.data?.metrics?.[selectedModel]?.test : null
  const unc = metricsState.data?.uncertainty
  const controls = meta?.controls || {}

  return (
    <div className="jd-page">
      <div className="jd-noprint">
        <PageHeading
          title="Assessment report"
          subtitle="Configure a station and scenario week, preview the research summary, or export the backend-generated PDF."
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
            />
          }
        />

        <Card
          title="Report configuration & export"
          subtitle="PDF downloads are generated directly by POST /api/report using the selected station, week, and scenario settings"
          className="jd-mb-16"
        >
          <div className="jd-report-toolbar">
            <div className="jd-report-controls">
              <div className="jd-field">
                <label htmlFor="jd-report-scope">Preview scope</label>
                <select
                  id="jd-report-scope"
                  value={reportScope}
                  onChange={(e) => setReportScope(e.target.value)}
                >
                  <option value="station">Selected station ({selectedSite?.location || '—'})</option>
                  <option value="all">All eight stations ({year})</option>
                </select>
              </div>

              <div className="jd-field">
                <label htmlFor="jd-report-week">Scenario / PDF week</label>
                <select
                  id="jd-report-week"
                  value={selectedWeek}
                  disabled={!seasonalRows.length}
                  onChange={(e) =>
                    setScenarioDraft((prev) => ({ ...prev, week: e.target.value }))
                  }
                >
                  {seasonalRows.length ? (
                    seasonalRows.map((r) => (
                      <option key={r.week_start} value={r.week_start}>
                        {r.week_start} to {r.week_end}
                      </option>
                    ))
                  ) : (
                    <option value="">No weeks in filter</option>
                  )}
                </select>
              </div>

              {['rainfall_change', 'discharge_change', 'sewage_change', 'industry_change'].map((key) => {
                const spec = controls[key]
                if (!spec) return null
                return (
                  <div className="jd-field" key={key}>
                    <label htmlFor={`jd-rep-${key}`}>
                      {spec.label}: {scenarioDraft[key] > 0 ? '+' : ''}
                      {scenarioDraft[key]}%
                    </label>
                    <input
                      id={`jd-rep-${key}`}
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

            <div className="jd-btnrow jd-mt-12">
              <button
                type="button"
                className="jd-btn"
                disabled={pdfBusy || !selectedWeek}
                onClick={handleDownloadPdf}
              >
                <FileDown size={15} />
                <span>{pdfBusy ? 'Generating backend PDF...' : 'Download backend PDF'}</span>
              </button>
              <button
                type="button"
                className="jd-btn jd-btn-secondary"
                disabled={scenarioBusy || !selectedWeek}
                onClick={refreshScenarioPreview}
              >
                <RefreshCw size={14} />
                <span>{scenarioBusy ? 'Updating preview...' : 'Refresh scenario preview'}</span>
              </button>
              <DownloadButton href={getDownloadUrl()}>
                Dataset CSV
              </DownloadButton>
              <button
                type="button"
                className="jd-btn jd-btn-secondary"
                onClick={() => window.print()}
              >
                <Printer size={14} />
                <span>Print view</span>
              </button>
            </div>

            {pdfError && <div className="jd-mt-12"><ErrorState error={pdfError} onRetry={handleDownloadPdf} /></div>}
          </div>
        </Card>
      </div>

      <article className="jd-report">
        <header className="jd-report-header">
          <div className="jd-eyebrow">JalDarpan · Environmental Research Workspace</div>
          <h1>Microplastic simulation assessment report</h1>
          <p className="jd-sub">
            {reportScope === 'all'
              ? `Ganga study network (${overviewRows.length || 8} locations)`
              : `${selectedSite?.location || siteId} (${siteId})`}{' '}
            · {year} · {season}
            {selectedWeek ? ` · Scenario week ${selectedWeek}` : ''}
          </p>
          <div className="jd-report-banner">
            RESEARCH SIMULATION REPORT — SYNTHETIC TARGET DATA (NOT MEASURED POLLUTION)
          </div>
        </header>

        <section className="jd-report-sec">
          <h2>01 / Executive summary</h2>
          {reportScope === 'all' ? (
            <p>
              This research report summarizes annual day-weighted simulated microplastic concentrations across{' '}
              {overviewRows.length || 8} Ganga study locations for {year}. Across the basin, mean simulated
              concentration is{' '}
              {overviewRows.length
                ? fmt(
                    overviewRows.reduce((s, r) => s + Number(r.concentration), 0) / overviewRows.length,
                    3,
                  )
                : '—'}{' '}
              particles/m³. These values come from the project&apos;s hybrid research simulation and do not
              represent field-measured river pollution or regulatory exceedance.
            </p>
          ) : (
            <p>
              For <strong>{selectedSite?.location || siteId}</strong> in {year}, the annual day-weighted
              simulated concentration is{' '}
              <strong>{chosenOverview ? fmt(chosenOverview.concentration, 3) : '—'} particles/m³</strong>{' '}
              (mean simulated discharge {chosenOverview ? fmtCompact(chosenOverview.discharge, 1) : '—'} m³/s,
              total NASA POWER rainfall {chosenOverview ? fmtCompact(chosenOverview.rainfall, 1) : '—'} mm,
              nominal flux {chosenOverview ? fmtCompact(chosenOverview.flux, 1) : '—'} particles/s).
              {scenarioResult && (
                <>
                  {' '}
                  For baseline week <strong>{scenarioResult.week_start}</strong>, the {selectedModel || 'fitted'}{' '}
                  model estimates <strong>{fmt(scenarioResult.baseline, 3)} particles/m³</strong> at baseline and{' '}
                  <strong>{fmt(scenarioResult.scenario, 3)} particles/m³</strong> under the selected scenario
                  inputs ({scenarioResult.change_pct == null ? '—' : fmtPct(scenarioResult.change_pct, 1, true)}
                  ), with a nominal 90% residual interval of{' '}
                  {fmt(scenarioResult.interval?.[0], 3)}–{fmt(scenarioResult.interval?.[1], 3)} particles/m³.
                </>
              )}
            </p>
          )}
        </section>

        <section className="jd-report-sec">
          <h2>02 / Concentration assessment</h2>
          {reportScope === 'all' ? (
            <DataGate state={overviewState} emptyMessage="Annual overview table unavailable.">
              {(rows) => (
                <div className="jd-tablewrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Site ID</th>
                        <th>Location</th>
                        <th className="jd-numcell">Mean concentration (particles/m³)</th>
                        <th className="jd-numcell">Nominal flux (particles/s)</th>
                        <th className="jd-numcell">Discharge (m³/s)</th>
                        <th className="jd-numcell">Rainfall (mm)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => (
                        <tr key={r.site_id}>
                          <td>{r.site_id}</td>
                          <td>{r.location}</td>
                          <td className="jd-numcell">{fmt(r.concentration, 3)}</td>
                          <td className="jd-numcell">{fmtCompact(r.flux, 1)}</td>
                          <td className="jd-numcell">{fmtCompact(r.discharge, 1)}</td>
                          <td className="jd-numcell">{fmtCompact(r.rainfall, 1)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </DataGate>
          ) : (
            <DataGate state={historyState} emptyMessage="Weekly profile unavailable.">
              {() =>
                seasonalRows.length ? (
                  <TrendLineChart
                    data={seasonalRows}
                    xKey="week_start"
                    yKey="mp_concentration_particles_m3"
                    seriesName="Weekly simulated concentration"
                    height={220}
                  />
                ) : (
                  <EmptyState message="No weekly rows available for this season." />
                )
              }
            </DataGate>
          )}
        </section>

        <section className="jd-report-sec">
          <h2>03 / Model reliability</h2>
          {metricsState.data ? (
            <>
              <div className="jd-detail-list">
                <DetailRow label="Selected model" value={selectedModel || '—'} />
                <DetailRow
                  label="Held-out test period (2024–2025)"
                  value={
                    testMetrics
                      ? `R² = ${fmt(testMetrics.r2, 3)} · RMSE = ${fmt(testMetrics.rmse, 3)} · MAE = ${fmt(
                          testMetrics.mae,
                          3,
                        )} particles/m³`
                      : '—'
                  }
                />
                <DetailRow
                  label="Uncertainty calibration (2023)"
                  value={
                    unc
                      ? `Nominal ${fmtPct(unc.nominal_level * 100, 0)} · half-width ±${fmt(
                          unc.half_width,
                          3,
                        )} · empirical test coverage ${fmtPct(unc.test_coverage * 100, 1)}`
                      : '—'
                  }
                />
              </div>
              <p className="jd-smallnote">{metricsState.data.scope}</p>
            </>
          ) : (
            <p className="jd-sub">Model evaluation metrics are unavailable from the backend.</p>
          )}
        </section>

        <section className="jd-report-sec">
          <h2>04 / Conditional scenario &amp; SHAP interpretation</h2>
          {scenarioBusy && !scenarioResult ? (
            <LoadingState label="Computing scenario attribution..." />
          ) : scenarioError ? (
            <ErrorState error={scenarioError} onRetry={refreshScenarioPreview} />
          ) : scenarioResult ? (
            <>
              <div className="jd-tablewrap jd-mb-12">
                <table>
                  <thead>
                    <tr>
                      <th>Leading feature</th>
                      <th className="jd-numcell">Scenario input</th>
                      <th className="jd-numcell">SHAP contribution (particles/m³)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(scenarioResult.contributions || []).slice(0, 6).map((c) => (
                      <tr key={c.feature}>
                        <td>{c.label}</td>
                        <td className="jd-numcell">{fmtCompact(c.value, 2)}</td>
                        <td className="jd-numcell">{fmtSigned(c.shap, 4)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {(scenarioResult.interpretation || []).map((line, i) => (
                <p key={i}>{line}</p>
              ))}
              <p className="jd-smallnote">
                Out-of-training-range features:{' '}
                {scenarioResult.outside_training_range?.length ? (
                  <Badge tone="high">{scenarioResult.outside_training_range.join(', ')}</Badge>
                ) : (
                  <Badge tone="observed">None individually flagged</Badge>
                )}
              </p>
            </>
          ) : (
            <p className="jd-sub">Select a location and week to inspect scenario attributions.</p>
          )}
        </section>

        <section className="jd-report-sec">
          <h2>05 / Decision-support considerations</h2>
          <p>
            Use this output to prioritize targeted field sampling, review data provenance in River Explorer,
            and compare seasonal sensitivity and interval widths before drawing environmental conclusions.
            SHAP attributions reflect conditional associations learned by the surrogate model and do not
            prove physical causation.
          </p>
        </section>

        <section className="jd-report-sec">
          <h2>06 / Limitations &amp; provenance</h2>
          <p>
            {meta?.scope ||
              'Research simulation: microplastic targets, discharge and anthropogenic inputs are synthetic. Not measured pollution, causal evidence or an operational forecast.'}{' '}
            Station coordinates are approximate study points and map visuals are schematic rather than GIS
            geometry. No health-risk or regulatory compliance claim is made.
          </p>
        </section>

        <div className="jd-report-foot">
          JalDarpan Research Workspace · Backend model: {selectedModel || 'Unavailable'} · Generated from live API endpoints
        </div>
      </article>
    </div>
  )
}
