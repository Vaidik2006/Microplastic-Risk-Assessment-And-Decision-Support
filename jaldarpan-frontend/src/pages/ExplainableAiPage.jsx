import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { apiRequest, endpoints } from '../api.js'
import { useApi } from '../hooks/useApi.js'
import { PageHeading, SharedFilters } from '../components/Layout.jsx'
import {
  Badge,
  Card,
  DataGate,
  EmptyState,
  ErrorState,
  ExplainBox,
  LoadingState,
} from '../components/Ui.jsx'
import {
  AleCurveChart,
  HorizontalBarList,
  ShapBeeswarmChart,
  ShapWaterfallChart,
} from '../components/Charts.jsx'
import { filterRowsBySeason, fmt, fmtSigned, isOfflineError } from '../utils/format.js'

export function ExplainableAiPage({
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
  const globalState = useApi(endpoints.globalExplain())
  const historyState = useApi(siteId ? endpoints.history(siteId, year) : '', [siteId, year])

  const [aleFeature, setAleFeature] = useState('discharge_m3_s')
  const aleState = useApi(aleFeature ? endpoints.ale(aleFeature) : '', [aleFeature])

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

  const [localState, setLocalState] = useState({
    loading: false,
    data: null,
    error: '',
    offline: false,
  })

  useEffect(() => {
    if (!siteId || !selectedWeek) {
      setLocalState({ loading: false, data: null, error: '', offline: false })
      return undefined
    }
    let active = true
    setLocalState((prev) => ({ loading: true, data: prev.data, error: '', offline: false }))

    apiRequest(endpoints.scenario(), {
      method: 'POST',
      body: JSON.stringify({
        site_id: siteId,
        week_start: selectedWeek,
        rainfall_change: 0,
        discharge_change: 0,
        sewage_change: 0,
        industry_change: 0,
      }),
    }).then(
      (data) => active && setLocalState({ loading: false, data, error: '', offline: false }),
      (err) =>
        active &&
        setLocalState({
          loading: false,
          data: null,
          error: err?.message || 'Failed to load local explanation',
          offline: isOfflineError(err),
        }),
    )

    return () => {
      active = false
    }
  }, [siteId, selectedWeek])

  const aleFeatureOptions = useMemo(() => {
    const feats = globalState.data?.features || []
    if (feats.length) return feats.map((f) => ({ key: f.feature, label: f.label }))
    return [
      { key: 'discharge_m3_s', label: 'River discharge' },
      { key: 'untreated_sewage_mld', label: 'Untreated sewage' },
      { key: 'rainfall_mm', label: 'Rainfall total' },
      { key: 'population_density_km2', label: 'Population density' },
      { key: 'industrial_discharge_mld', label: 'Industrial discharge' },
      { key: 'turbidity_ntu', label: 'Turbidity' },
    ]
  }, [globalState.data])

  const selectedAleLabel =
    aleFeatureOptions.find((f) => f.key === aleFeature)?.label || aleFeature

  const selectedSite = (meta?.sites || []).find((s) => s.site_id === siteId)

  return (
    <div className="jd-page">
      <PageHeading
        title="Explainable AI"
        subtitle="Inspect global and local SHAP feature contributions alongside Accumulated Local Effects (ALE) from the trained model."
        scope={
          globalState.data?.scope ||
          'SHAP and ALE summarize how the fitted surrogate model combines input features; they describe model contributions and do not prove environmental causation.'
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

      <div className="jd-grid jd-two">
        <Card
          title="Local prediction explanation (SHAP waterfall)"
          subtitle={`${selectedSite?.location || siteId || 'Selected site'} · baseline week ${selectedWeek || '—'}`}
          action={
            <select
              aria-label="Baseline week for local SHAP explanation"
              value={selectedWeek}
              disabled={!seasonalRows.length}
              onChange={(e) =>
                setScenarioDraft((prev) => ({ ...prev, week: e.target.value }))
              }
            >
              {seasonalRows.length ? (
                seasonalRows.map((row) => (
                  <option key={row.week_start} value={row.week_start}>
                    {row.week_start}
                  </option>
                ))
              ) : (
                <option value="">No weeks in filter</option>
              )}
            </select>
          }
        >
          {localState.loading && !localState.data ? (
            <LoadingState label="Computing local SHAP attribution via backend model..." />
          ) : localState.error ? (
            <ErrorState error={localState.error} offline={localState.offline} />
          ) : localState.data ? (
            <>
              <ShapWaterfallChart
                expectedValue={localState.data.expected_value}
                prediction={localState.data.baseline}
                contributions={localState.data.contributions}
              />
              <p className="jd-smallnote">
                Baseline prediction: {fmt(localState.data.baseline, 3)} particles/m³ · Reference E[f(x)]:{' '}
                {fmt(localState.data.expected_value, 3)} · SHAP sum: {fmt(localState.data.shap_sum, 3)}.
              </p>
            </>
          ) : (
            <EmptyState message="Select a location and year with available weekly records to inspect local SHAP values." />
          )}
        </Card>

        <Card
          title="Global SHAP beeswarm"
          subtitle={
            globalState.data
              ? `${globalState.data.method} · ${globalState.data.sample_count} held-out test rows`
              : 'Distribution of feature contributions across held-out sample'
          }
          action={globalState.data?.method && <Badge tone="modelled">{globalState.data.method}</Badge>}
        >
          <DataGate state={globalState} emptyMessage="Global SHAP beeswarm unavailable.">
            {(data) => <ShapBeeswarmChart beeswarm={data.beeswarm} maxFeatures={8} />}
          </DataGate>
        </Card>

        <Card
          title="Mean absolute SHAP importance"
          subtitle="Top 10 features ranked by mean |SHAP| on held-out test rows"
        >
          <DataGate state={globalState} emptyMessage="Global SHAP importance unavailable.">
            {(data) => (
              <HorizontalBarList
                items={(data.features || []).slice(0, 10).map((f) => ({
                  key: f.feature,
                  label: f.label,
                  value: f.importance,
                  color: f.feature === aleFeature ? '#078b8b' : '#2276b6',
                }))}
                digits={4}
                onSelect={(item) => setAleFeature(item.key)}
                selectedKey={aleFeature}
              />
            )}
          </DataGate>
          <p className="jd-smallnote">Click any feature bar to load its ALE curve on the right.</p>
        </Card>

        <Card
          title="Accumulated Local Effects (ALE)"
          subtitle={`First-order centered model effect for ${selectedAleLabel}`}
          action={
            <select
              aria-label="Select feature for ALE curve"
              value={aleFeature}
              onChange={(e) => setAleFeature(e.target.value)}
            >
              {aleFeatureOptions.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label}
                </option>
              ))}
            </select>
          }
        >
          <DataGate state={aleState} emptyMessage="ALE curve unavailable.">
            {(data) => (
              <>
                <AleCurveChart points={data.points || []} featureLabel={selectedAleLabel} />
                <p className="jd-smallnote">{data.scope}</p>
              </>
            )}
          </DataGate>
        </Card>
      </div>

      <div className="jd-grid jd-two">
        <Card
          title="Grouped feature attributions"
          subtitle="Signed net and absolute SHAP sums by variable group (not causal attribution)"
        >
          {localState.data?.groups?.length ? (
            <div className="jd-tablewrap">
              <table>
                <thead>
                  <tr>
                    <th>Feature group</th>
                    <th className="jd-numcell">Net signed SHAP</th>
                    <th className="jd-numcell">Total |SHAP|</th>
                  </tr>
                </thead>
                <tbody>
                  {localState.data.groups.map((g) => (
                    <tr key={g.group}>
                      <td>{g.group}</td>
                      <td className="jd-numcell">{fmtSigned(g.net, 4)}</td>
                      <td className="jd-numcell">{fmt(g.absolute, 4)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState message="Grouped attributions will appear once the baseline local explanation loads." />
          )}
        </Card>

        <Card
          title="Model interpretation & non-causation notice"
          subtitle={`${selectedSite?.location || siteId} · ${selectedWeek || year}`}
          action={
            <button
              type="button"
              className="jd-btn jd-btn-sm"
              onClick={() => navigate('/scenario')}
            >
              Test what-if scenario <ArrowRight size={13} />
            </button>
          }
        >
          <ExplainBox title="SHAP describes model contributions, not causation">
            SHAP attributions quantify how each input feature moves the fitted surrogate model&apos;s output
            relative to its reference distribution. Correlated inputs share attribution, and synthetic
            simulation targets cannot prove physical microplastic sources or causal mechanisms.
          </ExplainBox>

          {localState.data?.interpretation?.length > 0 && (
            <div className="jd-interp-list">
              {localState.data.interpretation.map((text, idx) => (
                <p key={idx} className="jd-body-copy">
                  {text}
                </p>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}
