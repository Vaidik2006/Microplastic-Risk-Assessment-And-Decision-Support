import { useEffect, useState } from 'react'
import { NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import {
  Activity, ArrowDown, ArrowRight, BarChart3, BookOpenText, BrainCircuit, ChartNoAxesCombined,
  ClipboardList, Database, Download, FlaskConical, Waves, Microscope, MapPinned, Sparkles,
} from 'lucide-react'
import {
  Bar, BarChart, CartesianGrid, Line, LineChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { apiRequest, endpoints, getApiStatus } from './api.js'

const navigation = [
  { label: 'Overview', path: '/dashboard', icon: BarChart3 },
  { label: 'River explorer', path: '/explorer', icon: Waves },
  { label: 'Analytics', path: '/analytics', icon: ChartNoAxesCombined },
  { label: 'Scenario lab', path: '/scenario', icon: FlaskConical },
  { label: 'Explainable AI', path: '/explain', icon: BrainCircuit },
  { label: 'Model performance', path: '/performance', icon: Activity },
  { label: 'Reports', path: '/reports', icon: ClipboardList },
  { label: 'Data & methodology', path: '/methodology', icon: Database },
  { label: 'Literature', path: '/literature', icon: BookOpenText },
]

const descriptions = {
  Overview: 'Environmental context and simulated concentration across study locations.',
  'River explorer': 'Explore historical environmental records at a selected study location.',
  Analytics: 'Seasonal patterns and statistical summaries across the study dataset.',
  'Scenario lab': 'Explore how the model responds to adjusted environmental inputs.',
  'Explainable AI': 'Understand model sensitivity and feature contributions.',
  'Model performance': 'Review validation and held-out evaluation of simulated targets.',
  Reports: 'Prepare a shareable research summary for a location and period.',
  'Data & methodology': 'Review data sources, provenance, assumptions, and limitations.',
  Literature: 'Browse published microplastic observation extracts used as context.',
}

function useApi(path, deps = []) {
  const [state, setState] = useState({ loading: true, data: null, error: '' })
  useEffect(() => {
    let active = true
    setState({ loading: true, data: null, error: '' })
    if (path.includes('//')) return () => { active = false }
    apiRequest(path).then(
      (data) => active && setState({ loading: false, data, error: '' }),
      (error) => active && setState({ loading: false, data: null, error: error.message }),
    )
    return () => { active = false }
  }, [path, ...deps])
  return state
}

function PageState({ state, children }) {
  if (state.loading) return <div className="panel message-panel"><div className="spinner" /><p>Loading research dataÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦</p></div>
  if (state.error) return <div className="panel message-panel error-panel"><strong>Could not load this view</strong><p>{state.error}</p><small>Check that the FastAPI server is running and try again.</small></div>
  if (state.data == null) return <div className="panel message-panel"><p>No data was returned for this selection.</p></div>
  return children(state.data)
}

function Panel({ title, subtitle, action, children, className = '' }) {
  return <section className={`panel content-panel ${className}`}><div className="panel-heading"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{action}</div>{children}</section>
}

function MetricCard({ label, value, note }) {
  return <div className="panel metric-card"><span>{label}</span><strong>{value}</strong><small>{note}</small></div>
}

function OriginBadge({ origin }) {
  if (!origin) return <span className="badge">Origin unavailable</span>
  const source = String(origin)
  const lower = source.toLowerCase()
  const label = lower.includes('imput') ? 'Imputed' : lower.includes('observ') ? 'Observed' : lower.includes('synthetic') ? 'Synthetic' : lower.includes('derived') ? 'Derived' : lower.includes('nasa') ? 'Modelled' : 'Source noted'
  return <span className={`badge badge-${label.toLowerCase()}`} title={source}>{label}</span>
}

function DownloadLink({ href, children = 'Download CSV' }) {
  return <a className="button subtle-button" href={href}><Download size={15} />{children}</a>
}

function Header({ meta, siteId, setSiteId, year, setYear, page }) {
  const current = navigation.find((item) => item.path === page) || navigation[0]
  const showLocation = ['/', '/explorer', '/analytics', '/scenario', '/reports'].includes(page)
  const showYear = ['/', '/explorer', '/scenario', '/reports'].includes(page)
  return <header className="topbar"><div className="breadcrumbs">Research workspace <span>/</span><strong>{current.label}</strong></div><div className="top-controls">
    {showLocation && meta?.sites?.length > 0 && <label>Location<select value={siteId} onChange={(e) => setSiteId(e.target.value)}>{meta.sites.map((s) => <option value={s.site_id} key={s.site_id}>{s.location}</option>)}</select></label>}
    {showYear && meta?.years?.length > 0 && <label>Year<select value={year} onChange={(e) => setYear(Number(e.target.value))}>{meta.years.map((y) => <option key={y} value={y}>{y}</option>)}</select></label>}
  </div><div className="mobile-brand">JalDarpan</div></header>
}

function PageIntro({ title, description, eyebrow = 'JALDARPAN / RIVER INTELLIGENCE', action }) {
  return <><div className="eyebrow">{eyebrow}</div><div className="page-heading-row"><div><h1>{title}</h1><p className="muted">{description}</p></div>{action}</div></>
}

function ScopeBanner({ text }) {
  return <div className="research-note"><strong>RESEARCH MODE</strong><span>{text || 'Modelled and simulated estimates are not live pollution readings or proven causal effects.'}</span></div>
}

function RiverSchematic({ sites, selected, onSelect }) {
  if (!sites?.length) return <div className="chart-empty">Site coordinates are unavailable.</div>
  const lats = sites.map((s) => Number(s.latitude_approx))
  const lons = sites.map((s) => Number(s.longitude_approx))
  const minLat = Math.min(...lats), maxLat = Math.max(...lats), minLon = Math.min(...lons), maxLon = Math.max(...lons)
  const points = sites.map((site) => ({
    ...site,
    x: 42 + ((Number(site.longitude_approx) - minLon) / (maxLon - minLon || 1)) * 600,
    y: 26 + ((maxLat - Number(site.latitude_approx)) / (maxLat - minLat || 1)) * 185,
  }))
  return <div className="schematic-wrap"><svg className="river-schematic" viewBox="0 0 680 250" role="img" aria-label="Schematic map of study sites based on approximate coordinates">
    <defs><pattern id="grid" width="66" height="43" patternUnits="userSpaceOnUse"><path d="M 66 0 L 0 0 0 43" fill="none" stroke="#DCE8E8" strokeWidth="1" /></pattern></defs>
    <rect x="0" y="0" width="680" height="250" fill="url(#grid)" />
    <polyline points={points.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#98DAF4" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" opacity=".9" />
    {points.map((p, i) => <g key={p.site_id} role="button" tabIndex="0" onClick={() => onSelect(p.site_id)} onKeyDown={(e) => e.key === 'Enter' && onSelect(p.site_id)} className="map-point">
      <circle cx={p.x} cy={p.y} r={p.site_id === selected ? 8 : 6} fill={p.site_id === selected ? '#F7D412' : '#45AD80'} stroke="white" strokeWidth="3" />
      <text x={p.x + 10} y={p.y + (i % 2 ? 18 : -9)}>{p.location}</text>
    </g>)}
  </svg><small>Coordinate based schematic from approximate site positions; river line is illustrative.</small></div>
}

function OverviewPage({ meta, siteId, setSiteId, year }) {
  const overviewState = useApi(endpoints.overview(year), [year])
  const historyState = useApi(endpoints.history(siteId, year), [siteId, year])
  const metricsState = useApi(endpoints.metrics())
  return <div className="page-content"><PageIntro title="Ganga River overview" description={`Environmental context and modelled concentration Ãƒâ€šÃ‚Â· ${year}`} action={<DownloadLink href={`${import.meta.env.VITE_API_BASE_URL || '/api'}${endpoints.download()}`}>Dataset CSV</DownloadLink>} />
    <ScopeBanner text={meta?.scope} />
    <PageState state={overviewState}>{(sites) => {
      const chosen = sites.find((s) => s.site_id === siteId) || sites[0]
      const rowCount = meta?.rows?.toLocaleString('en-IN') || 'ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â'
      return <>
        <div className="metrics-grid">
          <MetricCard label="Study locations" value={sites.length} note="Ganga main-channel study areas" />
          <MetricCard label="Weekly dataset rows" value={rowCount} note={`${meta?.years?.[0] || 'ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â'}ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Å“${meta?.years?.at(-1) || 'ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â'}`} />
          <MetricCard label="Selected site mean" value={chosen ? Number(chosen.concentration).toFixed(3) : 'ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â'} note={`Simulated particles/mÃƒâ€šÃ‚Â³ Ãƒâ€šÃ‚Â· ${chosen?.location || ''}`} />
          <MetricCard label="Held-out test RÃƒâ€šÃ‚Â²" value={metricsState.data?.metrics?.[metricsState.data?.selected]?.test?.r2 == null ? 'ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â' : Number(metricsState.data.metrics[metricsState.data.selected].test.r2).toFixed(3)} note={`${metricsState.data?.selected || 'Selected model'} Ãƒâ€šÃ‚Â· simulator fidelity only`} />
        </div>
        <div className="overview-grid">
          <Panel title="Spatial intelligence" subtitle="Select a study point to open its history."><RiverSchematic sites={meta?.sites} selected={siteId} onSelect={setSiteId} /></Panel>
          <Panel title="Location comparison" subtitle="Day-weighted annual mean Ãƒâ€šÃ‚Â· simulated particles/mÃƒâ€šÃ‚Â³"><div className="compare-list">{sites.map((s) => <button key={s.site_id} className={`compare-row ${s.site_id === siteId ? 'chosen' : ''}`} onClick={() => setSiteId(s.site_id)}><span>{s.location}</span><span className="bar-track"><i style={{ width: `${Math.max(2, 100 * s.concentration / Math.max(...sites.map(x => x.concentration)))}%` }} /></span><b>{Number(s.concentration).toFixed(3)}</b></button>)}</div></Panel>
          <Panel title={`${chosen?.location || 'Location'} Ãƒâ€šÃ‚Â· concentration trend`} subtitle="Weekly synthetic target"><PageState state={historyState}>{(history) => <div className="chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={history.rows}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#DCE8E8"/><XAxis dataKey="week_start" tickFormatter={(v) => String(v).slice(5)} minTickGap={36}/><YAxis width={44}/><Tooltip labelFormatter={(v) => `Week starting ${v}`} /><Line type="monotone" dataKey="mp_concentration_particles_m3" name="Simulated concentration" stroke="#45AD80" dot={false} strokeWidth={2}/></LineChart></ResponsiveContainer></div>}</PageState></Panel>
          <Panel title="Environmental context" subtitle={`${year} Ãƒâ€šÃ‚Â· ${chosen?.location || ''}`}><PageState state={historyState}>{(history) => {
            const rows = history.rows || []
            const rain = rows.reduce((sum, r) => sum + Number(r.rainfall_mm || 0), 0)
            const totalDays = rows.reduce((sum, r) => sum + Number(r.days_in_period || 0), 0) || 1
            const discharge = rows.reduce((sum, r) => sum + Number(r.discharge_m3_s || 0) * Number(r.days_in_period || 0), 0) / totalDays
            return <div className="context-cards"><MetricCard label="Rainfall total" value={rain.toLocaleString('en-IN', { maximumFractionDigits: 1 })} note="mm Ãƒâ€šÃ‚Â· NASA POWER"/><MetricCard label="Mean discharge" value={discharge.toLocaleString('en-IN', { maximumFractionDigits: 1 })} note="mÃƒâ€šÃ‚Â³/s Ãƒâ€šÃ‚Â· synthetic"/></div>
          }}</PageState></Panel>
        </div>
        <div className="page-footnote">All concentration and discharge values are simulated; environmental inputs carry provenance labels in River Explorer.</div>
      </>
    }}</PageState>
  </div>
}

function ExplorerPage({ meta, siteId, year }) {
  const state = useApi(endpoints.history(siteId, year), [siteId, year])
  const [measure, setMeasure] = useState('mp_concentration_particles_m3')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  useEffect(() => { setFromDate(''); setToDate('') }, [siteId, year])
  const fields = {
    mp_concentration_particles_m3: ['Simulated concentration', 'particles/mÃƒâ€šÃ‚Â³'],
    mp_flux_particles_s: ['Nominal flux', 'particles/s'],
    rainfall_mm: ['Rainfall', 'mm'],
    discharge_m3_s: ['River discharge', 'mÃƒâ€šÃ‚Â³/s'],
    ph: ['pH', 'pH'],
    do_mg_l: ['Dissolved oxygen', 'mg/L'],
    bod_mg_l: ['Biochemical oxygen demand', 'mg/L'],
    water_temperature_c: ['Water temperature', 'Ãƒâ€šÃ‚Â°C'],
  }
  return <div className="page-content"><PageIntro title="River explorer" description="Weekly environmental records, modelled outcomes, and cell-level provenance." action={<DownloadLink href={`${import.meta.env.VITE_API_BASE_URL || '/api'}${endpoints.download()}`}>Dataset CSV</DownloadLink>}/><ScopeBanner text={meta?.scope}/>
    <PageState state={state}>{(history) => <>
      <div className="metrics-grid compact-grid"><MetricCard label="Location" value={history.location} note={`Site ID Ãƒâ€šÃ‚Â· ${siteId}`}/><MetricCard label="Weekly records" value={history.rows.length} note={`Calendar year ${year}`}/><MetricCard label="Start" value={history.rows[0]?.week_start || 'ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â'} note="First available week"/><MetricCard label="End" value={history.rows.at(-1)?.week_end || 'ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â'} note="Last available week"/></div>
      <Panel title={`${history.location} weekly record`} subtitle="Filter the period and select a measure." action={<div className="chart-controls"><select aria-label="Chart measure" value={measure} onChange={(e) => setMeasure(e.target.value)}>{Object.entries(fields).map(([key, [label, unit]]) => <option key={key} value={key}>{label} ({unit})</option>)}</select><input aria-label="Start date" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)}/><input aria-label="End date" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)}/></div>}>
        {(() => { const filtered = history.rows.filter((r) => (!fromDate || r.week_start >= fromDate) && (!toDate || r.week_start <= toDate)); return filtered.length ? <div className="chart tall-chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={filtered}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#DCE8E8"/><XAxis dataKey="week_start" tickFormatter={(v) => String(v).slice(5)} minTickGap={35}/><YAxis width={52} unit={fields[measure][1]}/><Tooltip labelFormatter={(v) => `Week starting ${v}`} formatter={(v) => [fmt(v), fields[measure][1]]}/><Line dataKey={measure} name={fields[measure][0]} stroke="#45AD80" dot={false} strokeWidth={2}/></LineChart></ResponsiveContainer></div> : <div className="chart-empty">No weekly records fall within this date range.</div> })()}
      </Panel>
      <Panel title="Weekly observations and estimates" subtitle="Cell provenance is shown for each series; hover over a badge for the full source description."><div className="table-wrap"><table><thead><tr><th>Week</th><th>Concentration</th><th>Nominal flux</th><th>Rainfall</th><th>Discharge</th><th>pH</th><th>Dissolved oxygen</th><th>BOD</th></tr></thead><tbody>{history.rows.filter((r) => (!fromDate || r.week_start >= fromDate) && (!toDate || r.week_start <= toDate)).map((r) => { const p = history.provenance.find((item) => item.week_start === r.week_start) || {}; return <tr key={r.week_start}><td>{r.week_start}</td><td><span className="origin-cell">{fmt(r.mp_concentration_particles_m3)}<OriginBadge origin={p.mp_concentration_particles_m3}/></span></td><td><span className="origin-cell">{fmt(r.mp_flux_particles_s)} particles/s<OriginBadge origin={p.mp_flux_particles_s}/></span></td><td><span className="origin-cell">{fmt(r.rainfall_mm)} mm<OriginBadge origin={p.rainfall_mm}/></span></td><td><span className="origin-cell">{fmt(r.discharge_m3_s)} mÃƒâ€šÃ‚Â³/s<OriginBadge origin={p.discharge_m3_s}/></span></td><td><span className="origin-cell">{fmt(r.ph)}<OriginBadge origin={p.ph}/></span></td><td><span className="origin-cell">{fmt(r.do_mg_l)} mg/L<OriginBadge origin={p.do_mg_l}/></span></td><td><span className="origin-cell">{fmt(r.bod_mg_l)} mg/L<OriginBadge origin={p.bod_mg_l}/></span></td></tr> })}</tbody></table></div></Panel>
    </>}</PageState>
  </div>
}

function AnalyticsPage({ siteId }) {
  const state = useApi(endpoints.analytics())
  return <div className="page-content"><PageIntro title="Analytics" description="Seasonal and statistical analysis of the hybrid dataset."/><PageState state={state}>{(data) => <>
    <ScopeBanner text={data.scope}/>
    <div className="two-col"><Panel title="Seasonal mean concentration" subtitle={`${data.seasonal.find((row) => row.site_id === siteId)?.location || 'Selected location'} Ãƒâ€šÃ‚Â· simulated particles/mÃƒâ€šÃ‚Â³`}><div className="chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={data.seasonal.filter((row) => row.site_id === siteId)}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="season"/><YAxis/><Tooltip/><Bar dataKey="mean_concentration" name="Mean concentration" fill="#45AD80" radius={[5,5,0,0]}/></BarChart></ResponsiveContainer></div></Panel>
    <Panel title="Correlations with simulated concentration" subtitle="Pearson correlation across the study data"><div className="sensitivity-list">{data.correlations?.map((r) => <div className="sensitivity-row" key={r.feature}><span>{r.label}</span><div className="bar-track"><i className={r.correlation < 0 ? 'negative' : ''} style={{ width: `${Math.abs(r.correlation) * 100}%` }}/></div><b>{Number(r.correlation).toFixed(3)}</b></div>)}</div></Panel></div>
  </>}</PageState></div>
}

const initialChanges = { rainfall_change: 0, discharge_change: 0, sewage_change: 0, industry_change: 0 }

function ScenarioForm({ meta, siteId, year, reportMode = false }) {
  const historyState = useApi(endpoints.history(siteId, year), [siteId, year])
  const [week, setWeek] = useState('')
  const [changes, setChanges] = useState(initialChanges)
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [scope, setScope] = useState(meta?.scope || '')
  useEffect(() => { setScope(meta?.scope || '') }, [meta?.scope])
  useEffect(() => { setWeek(''); setResult(null); setError('') }, [siteId, year])
  const rows = historyState.data?.rows || []
  const selectedWeek = week || rows[0]?.week_start || ''
  const controls = meta?.controls || {}
  const fields = [
    ['rainfall_change', 'Rainfall'], ['discharge_change', 'River discharge'],
    ['sewage_change', 'Untreated sewage'], ['industry_change', 'Industrial discharge'],
  ]
  async function runScenario(event) {
    event.preventDefault(); setBusy(true); setError(''); setResult(null)
    try {
      const data = await apiRequest(endpoints.scenario(), { method: 'POST', body: JSON.stringify({ site_id: siteId, week_start: selectedWeek, ...Object.fromEntries(Object.entries(changes).map(([key, value]) => [key, Number(value)])) }) })
      setResult(data); setScope(data.scope || meta?.scope || '')
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  async function downloadReport() {
    setBusy(true); setError('')
    try {
      const response = await fetch(`${import.meta.env.VITE_API_BASE_URL || '/api'}${endpoints.report()}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ site_id: siteId, week_start: selectedWeek, ...Object.fromEntries(Object.entries(changes).map(([key, value]) => [key, Number(value)])) }) })
      if (!response.ok) {
        const body = await response.text()
        let message = body
        try { const parsed = JSON.parse(body); message = typeof parsed.detail === 'string' ? parsed.detail : body } catch { /* preserve plain text errors */ }
        throw new Error(message || `Request failed (${response.status})`)
      }
      const blob = await response.blob(), href = URL.createObjectURL(blob), a = document.createElement('a')
      a.href = href; a.download = `JalDarpan_${siteId}_${selectedWeek}.pdf`; a.click(); setTimeout(() => URL.revokeObjectURL(href), 1000)
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  return <>
    <div className="scenario-grid"><form className="panel content-panel scenario-form" onSubmit={runScenario}>
      <div className="panel-heading"><div><h2>{reportMode ? 'Report configuration' : 'Scenario controls'}</h2><p>Choose a week and adjust model inputs.</p></div></div>
      <label className="field-label">Baseline week<select value={selectedWeek} onChange={(e) => { setWeek(e.target.value); setResult(null) }} disabled={historyState.loading || !rows.length}>{rows.map((r) => <option key={r.week_start} value={r.week_start}>{r.week_start} ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â {r.week_end}</option>)}</select></label>
      {fields.map(([key, label]) => { const spec = controls[key] || {}; return <label className="range-field" key={key}><span>{label}<b>{Number(changes[key]) > 0 ? '+' : ''}{changes[key]}%</b></span><input type="range" min={spec.min ?? -100} max={spec.max ?? 100} step="1" value={changes[key]} onChange={(e) => setChanges((old) => ({ ...old, [key]: Number(e.target.value) }))}/><small>{spec.min ?? -100}% <span>{spec.max ?? 100}%</span></small></label> })}
      <div className="form-actions"><button className="button primary-button" type="submit" disabled={busy || !selectedWeek}>{busy ? 'WorkingÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦' : 'Run scenario'}</button><button className="button subtle-button" type="button" onClick={() => { setChanges(initialChanges); setResult(null); setError('') }}>Reset</button>{reportMode && <button className="button subtle-button" type="button" disabled={busy || !selectedWeek} onClick={downloadReport}><Download size={15}/>Download PDF</button>}</div>
      {error && <p className="inline-error">{error}</p>}
    </form>
    <Panel title={result ? `${result.location} Ãƒâ€šÃ‚Â· model response` : reportMode ? 'Included in the PDF' : 'Scenario results'} subtitle={result ? `Week starting ${result.week_start}` : 'Run the scenario to retrieve results from the API.'} className="result-panel">
      {result ? <><div className="result-metrics"><MetricCard label="Baseline" value={`${Number(result.baseline).toFixed(3)}`} note="Simulated particles/mÃƒâ€šÃ‚Â³"/><MetricCard label="Scenario" value={`${Number(result.scenario).toFixed(3)}`} note="Simulated particles/mÃƒâ€šÃ‚Â³"/><MetricCard label="Change" value={result.change_pct == null ? 'ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â' : `${Number(result.change_pct).toFixed(1)}%`} note="Relative model response"/><MetricCard label="Nominal flux" value={fmt(result.flux)} note="particles/s Ãƒâ€šÃ‚Â· assumed discharge"/></div>
        <h3 className="subheading">Local feature contributions</h3><div className="sensitivity-list">{result.contributions?.slice(0, 10).map((c) => { const width = Math.min(48, Math.abs(c.shap) * 18); return <div className="sensitivity-row" key={c.feature}><span>{c.label}</span><div className="bar-track centered-track"><i className={c.shap < 0 ? 'negative' : ''} style={{ width: `${width}%`, marginLeft: c.shap < 0 ? `calc(50% - ${width}%)` : '50%' }}/></div><b>{c.shap > 0 ? '+' : ''}{Number(c.shap).toFixed(3)}</b></div> })}</div>
        <p className="research-note compact-note">{result.scope}</p>{result.outside_training_range?.length > 0 && <p className="warning-line">Outside training ranges: {result.outside_training_range.join(', ')}</p>}</>
        : <ul className="included-list"><li>Baseline and modified model estimates</li><li>Nominal flux and relative change</li><li>SHAP contributions and range warnings</li><li>Data scope and model limitations</li></ul>}
    </Panel></div>
    <ScopeBanner text={scope}/>
  </>
}

function ExplainPage() {
  const state = useApi(endpoints.globalExplain())
  return <div className="page-content"><PageIntro title="Explainable AI" description="Global feature contributions calculated by the fitted model on a held-out sample."/><PageState state={state}>{(data) => <>
    <div className="two-col"><Panel title="Global feature importance" subtitle={`${data.method} Ãƒâ€šÃ‚Â· ${data.sample_count} held-out rows Ãƒâ€šÃ‚Â· mean absolute contribution`}><div className="sensitivity-list importance-list">{data.features?.map((f) => <div className="sensitivity-row" key={f.feature}><span>{f.label}</span><div className="bar-track"><i style={{ width: `${100 * f.importance / Math.max(...data.features.map(x => x.importance), 1e-12)}%` }}/></div><b>{Number(f.importance).toFixed(3)}</b></div>)}</div></Panel>
    <Panel title="How to interpret these results" subtitle="Model contribution, not causal explanation."><p className="body-copy">Contributions describe the fitted simulator surrogate, not real causal drivers. Positive local SHAP values increase the model output relative to its background expectation; negative values decrease it. Correlated inputs can share attribution.</p><div className="research-note">Explanations cannot establish actual sources of Ganga microplastic pollution.</div><NavLink className="button primary-button" to="/scenario">Explore a local explanation ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â„¢</NavLink></Panel></div>
    <ScopeBanner text={data.scope}/>
  </>}</PageState></div>
}

function PerformancePage() {
  const state = useApi(endpoints.metrics())
  const evaluation = useApi(endpoints.evaluation())
  return <div className="page-content"><PageIntro title="Model performance" description="Chronological validation and held-out evaluation against simulated targets."/><PageState state={state}>{(data) => <>
    <ScopeBanner text={data.scope}/><div className="metrics-grid compact-grid"><MetricCard label="Selected model" value={data.selected} note="Selection based on validation RMSE"/><MetricCard label="Test period" value={`${data.periods.test[0]}ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Å“${data.periods.test.at(-1)}`} note={`${data.counts.test.toLocaleString()} held-out rows`}/><MetricCard label="Held-out RÃƒâ€šÃ‚Â²" value={Number(data.metrics[data.selected].test.r2).toFixed(3)} note="Simulator fidelity; not accuracy %"/><MetricCard label="Held-out RMSE" value={Number(data.metrics[data.selected].test.rmse).toFixed(3)} note="Simulated particles/mÃƒâ€šÃ‚Â³"/></div>
    <Panel title="Validation model comparison" subtitle="Validation metrics Ãƒâ€šÃ‚Â· simulated target"><div className="table-wrap"><table><thead><tr><th>Model</th><th>RÃƒâ€šÃ‚Â²</th><th>RMSE</th><th>MAE</th></tr></thead><tbody>{Object.entries(data.metrics).map(([name, metrics]) => <tr key={name} className={name === data.selected ? 'selected-row' : ''}><td>{name}{name === data.selected ? ' Ãƒâ€šÃ‚Â· selected' : ''}</td><td>{fmt(metrics.validation.r2)}</td><td>{fmt(metrics.validation.rmse)}</td><td>{fmt(metrics.validation.mae)}</td></tr>)}</tbody></table></div></Panel>
    <Panel title="Test predictions and residuals" subtitle="Individual held-out records Ãƒâ€šÃ‚Â· first 120 rows shown" action={<DownloadLink href={`${import.meta.env.VITE_API_BASE_URL || '/api'}/download/evaluation`}>Evaluation CSV</DownloadLink>}><PageState state={evaluation}>{(rows) => <div className="table-wrap"><table><thead><tr><th>Site</th><th>Week</th><th>Simulated target</th><th>Prediction</th><th>Residual</th><th>Season</th></tr></thead><tbody>{rows.slice(0, 120).map((r, i) => <tr key={`${r.site_id}-${r.week_start}-${i}`}><td>{r.location}</td><td>{r.week_start}</td><td>{fmt(r.simulated_target)}</td><td>{fmt(r.prediction)}</td><td>{fmt(r.residual)}</td><td>{r.season}</td></tr>)}</tbody></table></div>}</PageState></Panel>
  </>}</PageState></div>
}

function MethodologyPage() {
  const sources = useApi(endpoints.sources())
  const meta = useApi(endpoints.meta())
  return <div className="page-content"><PageIntro title="Data & methodology" description="Source inventory, data lineage, assumptions, and research limitations."/><PageState state={sources}>{(data) => <>
    <ScopeBanner text={data.scope}/><Panel title="Data sources and methodology"><p className="body-copy preserve-lines">{data.methodology}</p><div className="source-links">{Object.entries(data.links || {}).map(([name, href]) => <a key={name} href={href} target="_blank" rel="noreferrer">{name} ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â€</a>)}</div></Panel>
    <div className="two-col"><Panel title="Cell-level provenance counts" subtitle="Counts supplied by the backend for source tracking."><div className="table-wrap"><table><thead><tr><th>Field</th><th>Provenance category</th><th>Cells</th></tr></thead><tbody>{Object.entries(data.counts || {}).flatMap(([field, counts]) => Object.entries(counts).map(([category, count]) => <tr key={`${field}-${category}`}><td>{field}</td><td><span className={`badge badge-${category.toLowerCase()}`}>{category}</span></td><td>{Number(count).toLocaleString('en-IN')}</td></tr>))}</tbody></table></div></Panel>
    <Panel title="Input controls and coverage"><PageState state={meta}>{(m) => <><p className="body-copy">{m.rows.toLocaleString('en-IN')} weekly records across {m.sites.length} study locations and years {m.years[0]}ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Å“{m.years.at(-1)}.</p><div className="table-wrap"><table><thead><tr><th>Scenario input</th><th>Range</th></tr></thead><tbody>{Object.entries(m.controls || {}).map(([key, value]) => <tr key={key}><td>{value.label}</td><td>{value.min}% to +{value.max}%</td></tr>)}</tbody></table></div></>}</PageState></Panel></div>
  </>}</PageState></div>
}

function LiteraturePage() {
  const state = useApi(endpoints.literature())
  return <div className="page-content"><PageIntro title="Literature" description="Published observation extracts supplied with the project dataset."/><PageState state={state}>{(rows) => <Panel title="Published evidence extracts" subtitle={`${rows.length} records Ãƒâ€šÃ‚Â· provided as source context, not direct calibration evidence`}><div className="table-wrap"><table><thead><tr>{Object.keys(rows[0] || {}).map((key) => <th key={key}>{key.replaceAll('_', ' ')}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i}>{Object.entries(r).map(([k, value]) => <td key={k}>{String(value ?? 'ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â').startsWith('http') ? <a href={String(value)} target="_blank" rel="noreferrer">Source ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â€</a> : String(value ?? 'ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â')}</td>)}</tr>)}</tbody></table></div></Panel>}</PageState></div>
}

function LandingPage({ apiStatus }) {
  const navigate = useNavigate()
  return <div className="landing-page">
    <header className="landing-nav"><a className="landing-brand" href="/" aria-label="Jal Darpan home"><span className="landing-mark"><Waves size={20}/></span><span>jal<span>darpan</span></span></a><nav><a href="#about">About</a><a href="#workflow">How it works</a><a href="#difference">Our approach</a></nav><button className="landing-nav-cta" onClick={() => navigate('/dashboard')}>Open dashboard <ArrowRight size={15}/></button></header>
    <main>
      <section className="landing-hero">
        <div className="hero-copy"><div className="landing-kicker"><span className="pulse-dot"/> RIVER MICROPLASTIC INTELLIGENCE</div><h1>See the river<br/>beneath the <em>surface.</em></h1><p className="hero-lede">JalDarpan brings river conditions, microplastic research, and model
    explanations into one clear workspace. Compare locations and explore how
    environmental changes affect simulated estimates.</p><div className="hero-actions"><button className="hero-primary" onClick={() => navigate('/dashboard')}>Try it out <ArrowRight size={17}/></button><a className="hero-secondary" href="#about">Discover the platform <ArrowDown size={15}/></a></div><div className="hero-footnote"><span className={`status-dot ${apiStatus.online ? 'online' : ''}`}/>{apiStatus.online ? 'Research engine connected' : 'Research workspace - sample dataset'}</div></div>
        <div className="hero-image-wrap"><img className="hero-reference-image" src="/hero-reference.png" alt="Illustration of a blue river winding through a pale landscape."/></div>
        <a className="scroll-cue" href="#about">SCROLL TO EXPLORE <ArrowDown size={13}/></a>
      </section>
      <section className="benefit-strip" aria-label="Platform benefits"><article><span className="benefit-icon"><MapPinned size={18}/></span><div><b>River-wide context</b><small>Explore multiple study locations</small></div></article><article><span className="benefit-icon"><Activity size={18}/></span><div><b>Trends over time</b><small>See weekly signals and patterns</small></div></article><article><span className="benefit-icon"><BrainCircuit size={18}/></span><div><b>Explainable models</b><small>Inspect drivers and performance</small></div></article><article><span className="benefit-icon"><Database size={18}/></span><div><b>Transparent sources</b><small>Review provenance and methods</small></div></article></section>
      <section className="landing-catalog" id="explore"><div className="catalog-heading"><div><div className="landing-kicker">START WITH A QUESTION</div><h2>Explore the workspace</h2></div><button onClick={() => navigate('/dashboard')}>View all <ArrowRight size={14}/></button></div><div className="catalog-grid"><button className="catalog-card" onClick={() => navigate('/dashboard')}><span className="catalog-visual visual-overview"><Waves size={38}/><i/><i/><i/></span><span className="catalog-title">River overview</span><span className="catalog-meta">Compare locations and annual trends</span><span className="catalog-link">Open overview <ArrowRight size={13}/></span></button><button className="catalog-card" onClick={() => navigate('/explorer')}><span className="catalog-visual visual-explorer"><ChartNoAxesCombined size={35}/><svg viewBox="0 0 240 60" aria-hidden="true"><path d="M0 44C25 36 28 45 51 28S83 31 104 20s34 20 55 3 39 10 81-17"/></svg></span><span className="catalog-title">River explorer</span><span className="catalog-meta">Inspect weekly records and sources</span><span className="catalog-link">Explore records <ArrowRight size={13}/></span></button><button className="catalog-card" onClick={() => navigate('/scenario')}><span className="catalog-visual visual-scenario"><FlaskConical size={34}/><span className="scenario-bubble">WHAT IF?</span></span><span className="catalog-title">Scenario lab</span><span className="catalog-meta">Test how model estimates respond</span><span className="catalog-link">Run a scenario <ArrowRight size={13}/></span></button></div></section>
      <section className="landing-categories"><div className="category-heading"><div className="landing-kicker">GO DEEPER</div><h2>Research tools for every layer.</h2><p>Move from observed context to model behavior and reporting.</p></div><div className="category-grid"><button onClick={() => navigate('/analytics')}><span className="category-symbol"><ChartNoAxesCombined size={19}/></span><b>Analytics</b><small>Patterns & correlations</small><ArrowRight size={14}/></button><button onClick={() => navigate('/explain')}><span className="category-symbol"><BrainCircuit size={19}/></span><b>Explainable AI</b><small>Feature contributions</small><ArrowRight size={14}/></button><button onClick={() => navigate('/performance')}><span className="category-symbol"><Activity size={19}/></span><b>Model performance</b><small>Validation & evaluation</small><ArrowRight size={14}/></button><button onClick={() => navigate('/reports')}><span className="category-symbol"><ClipboardList size={19}/></span><b>Reports</b><small>Build a research summary</small><ArrowRight size={14}/></button></div></section>
      <section className="landing-about" id="about"><div className="section-intro"><div className="landing-kicker">A CLEARER VIEW OF COMPLEX SYSTEMS</div><h2>From scattered signals<br/>to a <em>connected picture.</em></h2><p>Microplastic evidence comes from different places, time periods, and sources. JalDarpan brings research records, river conditions, and model outputs into one view, while showing where the data comes from and what the simulation can tell us.</p></div><div className="about-note"><span className="note-icon"><Microscope size={19}/></span><div><b>A decision-support tool</b><p>Use it to explore patterns and identify questions for further investigation. It complements field sampling and laboratory analysis; it does not replace them.</p></div></div></section>
      <section className="landing-workflow" id="workflow"><div className="workflow-heading"><div><div className="landing-kicker">A PRACTICAL RESEARCH LOOP</div><h2>Explore. Understand. <em>Investigate.</em></h2></div><p>Move from regional context to a focused, explainable question.</p></div><div className="workflow-steps"><article><div className="step-top"><span>01</span><MapPinned size={20}/></div><h3>Choose a river site</h3><p>Start with a location and time period to see the available environmental context and study coverage.</p></article><article><div className="step-top"><span>02</span><ChartNoAxesCombined size={20}/></div><h3>Explore the signals</h3><p>Compare trends alongside rainfall, discharge and other factors, with source and provenance labels in view.</p></article><article><div className="step-top"><span>03</span><Sparkles size={20}/></div><h3>Test a scenario</h3><p>Adjust model inputs to explore how estimates respond, then review explainability, evaluation and report views.</p></article></div></section>
      <section className="landing-difference" id="difference"><div className="difference-visual"><div className="difference-card"><span className="difference-icon"><BrainCircuit size={20}/></span><span className="landing-kicker">BUILT FOR TRANSPARENT EXPLORATION</span><div className="signal-row"><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/></div><div className="signal-caption"><span>Environmental context</span><b>&#8594;</b><span>Modelled estimate</span></div><div className="difference-foot"><span>OBSERVED</span><span>MODELLED</span><span>SIMULATED</span></div></div></div><div className="difference-copy"><div className="landing-kicker">WHAT MAKES IT USEFUL</div><h2>More context.<br/><em>Clearer limits.</em></h2><p>Microplastic reports built from laboratory analysis remain essential evidence. Jal Darpan addresses a different gap: the difficulty of connecting sparse observations with changing river conditions and making model assumptions easy to inspect.</p><ul><li><span>01</span><div><b>Context in one place</b><small>Study records, environmental inputs and trends together.</small></div></li><li><span>02</span><div><b>Traceable signals</b><small>See provenance labels and data methodology alongside results.</small></div></li><li><span>03</span><div><b>Testable assumptions</b><small>Explore scenarios and model behavior without treating estimates as measurements.</small></div></li></ul></div></section>
      <section className="landing-cta"><div><div className="landing-kicker">YOUR NEXT QUESTION STARTS HERE</div><h2>Bring the river into focus.</h2><p>Open the research workspace to explore available locations, patterns and scenarios.</p></div><button className="hero-primary" onClick={() => navigate('/dashboard')}>Try Jal Darpan <ArrowRight size={17}/></button><span className="cta-ripple ripple-a"/><span className="cta-ripple ripple-b"/></section>
    </main><footer className="landing-footer"><a className="landing-brand" href="/"><span className="landing-mark"><Waves size={18}/></span><span>jal<span>darpan</span></span></a><span>River intelligence for research and exploration.</span><a href="#about">Back to top &#8593;</a></footer>
  </div>
}

function ReportsPage(props) {
  return <div className="page-content"><PageIntro title="Environmental reports" description="Generate a PDF from the chosen location, year, week, and scenario."/><ScenarioForm {...props} reportMode/></div>
}

function fmt(value) { return value == null || !Number.isFinite(Number(value)) ? 'ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â' : Number(value).toFixed(3) }

export default function App() {
  const location = useLocation(), navigate = useNavigate()
  const metaState = useApi(endpoints.meta())
  const meta = metaState.data
  const [siteId, setSiteId] = useState('')
  const [year, setYear] = useState(2025)
  const [apiStatus, setApiStatus] = useState({ online: false, checking: true })
  useEffect(() => { getApiStatus().then((s) => setApiStatus({ ...s, checking: false })) }, [])
  useEffect(() => {
    if (!meta) return
    if (!meta.sites.some((site) => site.site_id === siteId)) setSiteId(meta.sites[0]?.site_id || '')
    if (!meta.years.includes(year)) setYear(meta.years.at(-1))
  }, [meta, siteId, year])
  const pageProps = { meta, siteId, setSiteId, year }
  if (location.pathname === '/') return <LandingPage apiStatus={apiStatus}/>
  return <div className="app-shell">
    <aside className="sidebar"><div className="brand"><div className="brand-mark"><Waves size={22}/></div><div><strong>JalDarpan</strong><small>RIVER INTELLIGENCE</small></div></div>
      <div className="nav-caption">WORKSPACE</div><nav aria-label="Main navigation">{navigation.map(({ label, path, icon: Icon }) => <NavLink end={path === '/'} key={path} to={path} className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}><Icon size={17}/><span>{label}</span></NavLink>)}</nav>
      <div className="sidebar-footer"><span className={`status-dot ${apiStatus.online ? 'online' : ''}`}/>{apiStatus.checking ? 'Checking APIÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦' : apiStatus.online ? 'Analysis engine online' : 'API not connected'}<small>Research environment<br/>Ganga River Ãƒâ€šÃ‚Â· India</small></div>
    </aside>
    <main className="main-area"><Header meta={meta} siteId={siteId} setSiteId={setSiteId} year={year} setYear={setYear} page={location.pathname}/>
      {metaState.error && <div className="global-error">The backend metadata endpoint could not be reached: {metaState.error}</div>}
      <Routes>
        <Route path="/dashboard" element={<OverviewPage {...pageProps}/>}/>
        <Route path="/explorer" element={<ExplorerPage {...pageProps}/>}/>
        <Route path="/analytics" element={<AnalyticsPage siteId={siteId}/>}/>
        <Route path="/scenario" element={<div className="page-content"><PageIntro title="Scenario lab" description={descriptions['Scenario lab']}/><ScenarioForm {...pageProps}/></div>}/>
        <Route path="/explain" element={<ExplainPage/>}/>
        <Route path="/performance" element={<PerformancePage/>}/>
        <Route path="/reports" element={<ReportsPage {...pageProps}/>}/>
        <Route path="/methodology" element={<MethodologyPage/>}/>
        <Route path="/literature" element={<LiteraturePage/>}/>
        <Route path="*" element={<div className="page-content"><button className="button subtle-button" onClick={() => navigate('/dashboard')}>Return to overview</button></div>}/>
      </Routes>
    </main>
  </div>
}