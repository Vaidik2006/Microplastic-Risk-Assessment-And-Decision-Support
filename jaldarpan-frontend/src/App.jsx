import { useEffect, useRef, useState } from 'react'
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import {
  Activity, ArrowDown, ArrowRight, BrainCircuit, ChartNoAxesCombined,
  ClipboardList, Database, FlaskConical, MapPinned, Microscope, Sparkles, Waves,
} from 'lucide-react'
import { endpoints, getApiStatus } from './api.js'
import { useApi } from './hooks/useApi.js'
import { Sidebar, TopBar } from './components/Layout.jsx'
import { ErrorState } from './components/Ui.jsx'
import { OverviewPage } from './pages/OverviewPage.jsx'
import { RiverExplorerPage } from './pages/RiverExplorerPage.jsx'
import { AnalyticsPage } from './pages/AnalyticsPage.jsx'
import { ModelEvaluationPage } from './pages/ModelEvaluationPage.jsx'
import { ExplainableAiPage } from './pages/ExplainableAiPage.jsx'
import { ScenarioSimulatorPage } from './pages/ScenarioSimulatorPage.jsx'
import { UncertaintyPage } from './pages/UncertaintyPage.jsx'
import { AssessmentReportPage } from './pages/AssessmentReportPage.jsx'
import { DataMethodologyPage, LiteraturePage } from './pages/DataMethodologyPage.jsx'

function LandingPage({ apiStatus }) {
  const navigate = useNavigate()
  return <div className="landing-page">
    <header className="landing-nav"><a className="landing-brand" href="/" aria-label="JalDarpan home"><img className="landing-logo" src="/assets/jaldarpan-logo.png" alt="JalDarpan" width="132" height="44"/></a><nav><a href="#about">About</a><a href="#workflow">How it works</a><a href="#difference">Our approach</a></nav><button className="landing-nav-cta" onClick={() => navigate('/dashboard')}>Open dashboard <ArrowRight size={15}/></button></header>
    <main>
      <section className="landing-hero">
        <div className="hero-copy"><div className="landing-kicker"><span className="pulse-dot"/> RIVER MICROPLASTIC INTELLIGENCE</div><h1>See the river<br/>beneath the <em>surface.</em></h1><p className="hero-lede">JalDarpan brings river conditions, microplastic research, and model
     explanations into one clear workspace. Compare locations and explore how
     environmental changes affect simulated estimates.</p><div className="hero-actions"><button className="hero-primary" onClick={() => navigate('/dashboard')}>Try it out <ArrowRight size={17}/></button><a className="hero-secondary" href="#workflow" onClick={(event) => { event.preventDefault(); document.getElementById('workflow')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}>See how it works <ArrowDown size={15}/></a></div><div className={`hero-footnote ${apiStatus.checking ? 'is-checking' : apiStatus.online ? 'is-online' : 'is-offline'}`} role="status" aria-live="polite"><span className={`status-dot ${apiStatus.checking ? 'checking' : apiStatus.online ? 'online' : 'offline'}`}/>{apiStatus.checking ? 'Checking research engine' : apiStatus.online ? 'Research engine connected' : 'Research workspace'}</div></div>
         <div className="hero-image-wrap"><img className="hero-reference-image" src="/hero-reference.png" alt="Illustration of a blue river winding through a pale landscape."/><div className="hero-current" aria-hidden="true">
           <svg viewBox="0 0 1200 520" preserveAspectRatio="none">
             <path className="hero-current-ribbon hero-current-ribbon-wide" d="M-80 385 C135 265 230 455 430 344 S760 208 1280 316" />
             <path className="hero-current-ribbon hero-current-ribbon-mid" d="M-100 405 C120 292 250 474 450 365 S790 230 1290 333" />
             <path className="hero-current-ribbon hero-current-ribbon-light" d="M-120 425 C112 315 266 492 465 382 S810 250 1300 348" />
             <g className="hero-particle"><circle cx="215" cy="350" r="3"/><animateMotion dur="17s" repeatCount="indefinite" path="M-80 385 C135 265 230 455 430 344 S760 208 1280 316" /></g>
             <g className="hero-particle hero-particle-b"><circle cx="535" cy="295" r="2.5"/><animateMotion dur="21s" begin="-7s" repeatCount="indefinite" path="M-100 430 C120 316 272 502 470 390 S820 262 1290 350" /></g>
             <g className="hero-particle hero-particle-c"><circle cx="820" cy="255" r="2"/><animateMotion dur="19s" begin="-12s" repeatCount="indefinite" path="M-80 385 C135 265 230 455 430 344 S760 208 1280 316" /></g>
           </svg>
         </div></div>
        <a className="scroll-cue" href="#about">SCROLL TO EXPLORE <ArrowDown size={13}/></a>
      </section>
      <section className="benefit-strip" aria-label="Platform benefits"><article><span className="benefit-icon"><MapPinned size={18}/></span><div><b>River-wide context</b><small>Explore multiple study locations</small></div></article><article><span className="benefit-icon"><Activity size={18}/></span><div><b>Trends over time</b><small>See weekly signals and patterns</small></div></article><article><span className="benefit-icon"><BrainCircuit size={18}/></span><div><b>Explainable models</b><small>Inspect drivers and performance</small></div></article><article><span className="benefit-icon"><Database size={18}/></span><div><b>Transparent sources</b><small>Review provenance and methods</small></div></article></section>
      <section className="landing-catalog" id="explore"><div className="catalog-heading"><div><div className="landing-kicker">START WITH A QUESTION</div><h2>Explore the workspace</h2></div><button onClick={() => navigate('/dashboard')}>View all <ArrowRight size={14}/></button></div><div className="catalog-grid"><button className="catalog-card" onClick={() => navigate('/dashboard')}><span className="catalog-visual visual-overview"><Waves size={38}/><i/><i/><i/></span><span className="catalog-title">River overview</span><span className="catalog-meta">Compare locations and annual trends</span><span className="catalog-link">Open overview <ArrowRight size={13}/></span></button><button className="catalog-card" onClick={() => navigate('/explorer')}><span className="catalog-visual visual-explorer"><ChartNoAxesCombined size={35}/><svg viewBox="0 0 240 60" aria-hidden="true"><path d="M0 44C25 36 28 45 51 28S83 31 104 20s34 20 55 3 39 10 81-17"/></svg></span><span className="catalog-title">River explorer</span><span className="catalog-meta">Inspect weekly records and sources</span><span className="catalog-link">Explore records <ArrowRight size={13}/></span></button><button className="catalog-card" onClick={() => navigate('/scenario')}><span className="catalog-visual visual-scenario"><FlaskConical size={34}/><span className="scenario-bubble">WHAT IF?</span></span><span className="catalog-title">Scenario lab</span><span className="catalog-meta">Test how model estimates respond</span><span className="catalog-link">Run a scenario <ArrowRight size={13}/></span></button></div></section>
      <section className="landing-categories"><div className="category-heading"><div className="landing-kicker">GO DEEPER</div><h2>Research tools for every layer.</h2><p>Move from observed context to model behavior and reporting.</p></div><div className="category-grid"><button onClick={() => navigate('/analytics')}><span className="category-symbol"><ChartNoAxesCombined size={19}/></span><b>Analytics</b><small>Patterns & correlations</small><ArrowRight size={14}/></button><button onClick={() => navigate('/explain')}><span className="category-symbol"><BrainCircuit size={19}/></span><b>Explainable AI</b><small>Feature contributions</small><ArrowRight size={14}/></button><button onClick={() => navigate('/performance')}><span className="category-symbol"><Activity size={19}/></span><b>Model performance</b><small>Validation & evaluation</small><ArrowRight size={14}/></button><button onClick={() => navigate('/reports')}><span className="category-symbol"><ClipboardList size={19}/></span><b>Reports</b><small>Build a research summary</small><ArrowRight size={14}/></button></div></section>
      <section className="landing-about" id="about"><div className="section-intro"><div className="landing-kicker">A CLEARER VIEW OF COMPLEX SYSTEMS</div><h2>From scattered signals<br/>to a <em>connected picture.</em></h2><p>Microplastic evidence comes from different places, time periods, and sources. JalDarpan brings research records, river conditions, and model outputs into one view, while showing where the data comes from and what the simulation can tell us.</p></div><div className="about-note"><span className="note-icon"><Microscope size={19}/></span><div><b>A decision-support tool</b><p>Use it to explore patterns and identify questions for further investigation. It complements field sampling and laboratory analysis; it does not replace them.</p></div></div></section>
      <section className="landing-workflow" id="workflow"><div className="workflow-heading"><div><div className="landing-kicker">A PRACTICAL RESEARCH LOOP</div><h2>Explore. Understand. <em>Investigate.</em></h2></div><p>Move from regional context to a focused, explainable question.</p></div><div className="workflow-steps"><article><div className="step-top"><span>01</span><MapPinned size={20}/></div><h3>Choose a river site</h3><p>Start with a location and time period to see the available environmental context and study coverage.</p></article><article><div className="step-top"><span>02</span><ChartNoAxesCombined size={20}/></div><h3>Explore the signals</h3><p>Compare trends alongside rainfall, discharge and other factors, with source and provenance labels in view.</p></article><article><div className="step-top"><span>03</span><Sparkles size={20}/></div><h3>Test a scenario</h3><p>Adjust model inputs to explore how estimates respond, then review explainability, evaluation and report views.</p></article></div></section>
      <section className="landing-difference" id="difference"><div className="difference-visual"><div className="difference-card"><span className="difference-icon"><BrainCircuit size={20}/></span><span className="landing-kicker">BUILT FOR TRANSPARENT EXPLORATION</span><div className="signal-row"><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/></div><div className="signal-caption"><span>Environmental context</span><b>&#8594;</b><span>Modelled estimate</span></div><div className="difference-foot"><span>OBSERVED</span><span>MODELLED</span><span>SIMULATED</span></div></div></div><div className="difference-copy"><div className="landing-kicker">WHAT MAKES IT USEFUL</div><h2>More context.<br/><em>Clearer limits.</em></h2><p>Microplastic reports built from laboratory analysis remain essential evidence. Jal Darpan addresses a different gap: the difficulty of connecting sparse observations with changing river conditions and making model assumptions easy to inspect.</p><ul><li><span>01</span><div><b>Context in one place</b><small>Study records, environmental inputs and trends together.</small></div></li><li><span>02</span><div><b>Traceable signals</b><small>See provenance labels and data methodology alongside results.</small></div></li><li><span>03</span><div><b>Testable assumptions</b><small>Explore scenarios and model behavior without treating estimates as measurements.</small></div></li></ul></div></section>
      <section className="landing-cta"><div><div className="landing-kicker">YOUR NEXT QUESTION STARTS HERE</div><h2>Bring the river into focus.</h2><p>Open the research workspace to explore available locations, patterns and scenarios.</p></div><button className="hero-primary" onClick={() => navigate('/dashboard')}>Try Jal Darpan <ArrowRight size={17}/></button><span className="cta-ripple ripple-a"/><span className="cta-ripple ripple-b"/></section>
    </main><footer className="landing-footer"><a className="landing-brand" href="/" aria-label="JalDarpan home"><img className="landing-logo landing-logo-footer" src="/assets/jaldarpan-logo.png" alt="JalDarpan" width="102" height="34"/></a><span>River intelligence for research and exploration.</span><a href="#about">Back to top &#8593;</a></footer>
  </div>
}

export default function App() {
  const location = useLocation()
  const navigate = useNavigate()
  const metaState = useApi(endpoints.meta())
  const meta = metaState.data

  const [siteId, setSiteId] = useState('')
  const [year, setYear] = useState(2025)
  const [season, setSeason] = useState('All seasons')
  const [scenarioDraft, setScenarioDraft] = useState({
    week: '',
    rainfall_change: 0,
    discharge_change: 0,
    sewage_change: 0,
    industry_change: 0,
  })
  const [menuOpen, setMenuOpen] = useState(false)
  const menuTriggerRef = useRef(null)
  const [apiStatus, setApiStatus] = useState({ online: false, checking: true })

  useEffect(() => {
    let active = true
    getApiStatus().then((status) => {
      if (active) setApiStatus({ ...status, checking: false })
    })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    setMenuOpen(false)
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [location.pathname])

  useEffect(() => {
    if (!meta) return
    if (meta.sites?.length && !meta.sites.some((s) => s.site_id === siteId)) {
      const defaultSite = meta.sites.find((s) => s.site_id === 'G04') || meta.sites[0]
      setSiteId(defaultSite.site_id)
    }
    if (meta.years?.length && !meta.years.includes(year)) {
      setYear(meta.years[meta.years.length - 1])
    }
  }, [meta, siteId, year])

  if (location.pathname === '/') {
    return <LandingPage apiStatus={apiStatus} />
  }

  const sharedProps = {
    meta,
    siteId,
    setSiteId,
    year,
    setYear,
    season,
    setSeason,
    scenarioDraft,
    setScenarioDraft,
  }

  return (
    <div className="jd-shell">
      <a className="jd-skip-link" href="#jd-main-content">
        Skip to main content
      </a>

      <Sidebar
        apiStatus={apiStatus}
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        triggerRef={menuTriggerRef}
      />

      <div className="jd-workspace">
        <TopBar
          currentPath={location.pathname}
          apiStatus={apiStatus}
          menuOpen={menuOpen}
          onMenuToggle={() => setMenuOpen((o) => !o)}
          triggerRef={menuTriggerRef}
        />

        <main id="jd-main-content" className="jd-main">
          {metaState.error && (
            <div className="jd-mb-16">
              <ErrorState
                error={metaState.error}
                offline={metaState.offline}
                onRetry={metaState.retry}
              />
            </div>
          )}

          <Routes>
            <Route path="/dashboard" element={<OverviewPage {...sharedProps} />} />
            <Route path="/explorer" element={<RiverExplorerPage {...sharedProps} />} />
            <Route path="/analytics" element={<AnalyticsPage {...sharedProps} />} />
            <Route path="/performance" element={<ModelEvaluationPage {...sharedProps} />} />
            <Route path="/explain" element={<ExplainableAiPage {...sharedProps} />} />
            <Route path="/scenario" element={<ScenarioSimulatorPage {...sharedProps} />} />
            <Route path="/uncertainty" element={<UncertaintyPage {...sharedProps} />} />
            <Route path="/reports" element={<AssessmentReportPage {...sharedProps} />} />
            <Route path="/methodology" element={<DataMethodologyPage {...sharedProps} />} />
            <Route path="/literature" element={<LiteraturePage {...sharedProps} />} />
            <Route
              path="*"
              element={
                <div className="jd-card">
                  <h2>Page not found</h2>
                  <p className="jd-sub">Return to the river intelligence overview.</p>
                  <div className="jd-mt-12">
                    <button type="button" className="jd-btn" onClick={() => navigate('/dashboard')}>
                      Go to Overview
                    </button>
                  </div>
                </div>
              }
            />
          </Routes>
        </main>
      </div>
    </div>
  )
}
