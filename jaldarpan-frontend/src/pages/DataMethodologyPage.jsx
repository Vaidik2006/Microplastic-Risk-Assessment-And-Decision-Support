import { ExternalLink } from 'lucide-react'
import { endpoints, getDownloadUrl } from '../api.js'
import { useApi } from '../hooks/useApi.js'
import { PageHeading } from '../components/Layout.jsx'
import {
  Badge,
  Card,
  DataGate,
  DetailRow,
  DownloadButton,
  ExplainBox,
  OriginBadge,
} from '../components/Ui.jsx'
import { fmtInt } from '../utils/format.js'

const DOWNLOAD_ARTIFACTS = [
  { kind: null, label: 'Hybrid scenario dataset (CSV)' },
  { kind: 'provenance', label: 'Cell provenance matrix (CSV)' },
  { kind: 'observed', label: 'Observed CWC extract (CSV)' },
  { kind: 'literature', label: 'Published literature extract (CSV)' },
  { kind: 'evaluation', label: 'Held-out evaluation predictions (CSV)' },
  { kind: 'methodology', label: 'Methodology notes (TXT)' },
]

const API_INTEGRATION_MAP = [
  ['Overview', '/api/overview/{year}, /api/history/{site}/{year}, /api/metrics, /api/analytics, /api/evaluation', 'Live backend'],
  ['River Explorer', '/api/sites, /api/overview/{year}, /api/history/{site}/{year}, /api/analytics', 'Live backend (schematic map)'],
  ['Environmental Analytics', '/api/analytics, /api/heatmaps, /api/history/{site}/{year}', 'Live backend'],
  ['ML Model Evaluation', '/api/metrics, /api/evaluation', 'Live backend (LOSO & log-target unavailable)'],
  ['Explainable AI', '/api/explain/global, /api/ale/{feature}, POST /api/scenario', 'Live backend'],
  ['Scenario Simulator', 'POST /api/scenario, /api/meta, /api/history/{site}/{year}', 'Live backend'],
  ['Uncertainty', '/api/metrics, /api/evaluation, POST /api/scenario', 'Live backend (no regulatory bands)'],
  ['Assessment Report', 'POST /api/report, POST /api/scenario, /api/overview/{year}, /api/download', 'Live backend PDF & CSV'],
  ['Data & Methodology', '/api/sources, /api/feature-contract, /api/literature, /api/download/{kind}', 'Live backend'],
]

export function DataMethodologyPage({ meta }) {
  const sourcesState = useApi(endpoints.sources())
  const contractState = useApi(endpoints.featureContract())
  const litState = useApi(endpoints.literature())

  return (
    <div className="jd-page">
      <PageHeading
        title="Data & methodology"
        subtitle="Keep scientific provenance, feature availability contracts, published context, and limitations visible."
        scope={sourcesState.data?.scope || meta?.scope}
      />

      <div className="jd-grid jd-two">
        <Card
          title="Data provenance & source links"
          subtitle="Categories tracked per cell in the backend dataset"
        >
          <div className="jd-detail-list">
            <DetailRow label="Observed" value={<Badge tone="observed">CWC observed weekly mean</Badge>} />
            <DetailRow label="Modelled" value={<Badge tone="modelled">NASA POWER gridded estimates</Badge>} />
            <DetailRow label="Imputed" value={<Badge tone="imputed">Earlier-year / cold-start imputation</Badge>} />
            <DetailRow label="Synthetic" value={<Badge tone="synthetic">Synthetic scenario target &amp; priors</Badge>} />
            <DetailRow label="Derived" value={<Badge tone="derived">Computed from concentration × discharge</Badge>} />
            <DetailRow label="Literature" value={<Badge tone="literature">Published Toxics Link context</Badge>} />
          </div>

          <DataGate state={sourcesState} emptyMessage="Source metadata unavailable.">
            {(data) => (
              <div className="jd-mt-12">
                <DetailRow label="Discharge data status" value={data.discharge_status || '—'} />
                <DetailRow label="Published literature records" value={fmtInt(data.literature_records)} />
                <div className="jd-linkrow jd-mt-12">
                  {Object.entries(data.links || {}).map(([name, href]) => (
                    <a
                      key={name}
                      href={href}
                      target="_blank"
                      rel="noreferrer"
                      className="jd-btn jd-btn-secondary jd-btn-sm"
                    >
                      <span>{name}</span>
                      <ExternalLink size={12} aria-hidden="true" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </DataGate>
        </Card>

        <Card title="Methodology & scope" subtitle="Project dataset and modeling boundaries">
          <div className="jd-detail-list">
            <DetailRow
              label="Study period"
              value={meta?.years?.length ? `${meta.years[0]}–${meta.years.at(-1)}` : '—'}
            />
            <DetailRow
              label="Dataset size"
              value={
                meta
                  ? `${fmtInt(meta.rows)} weekly rows × ${fmtInt(meta.columns)} columns`
                  : '—'
              }
            />
            <DetailRow label="Selected model" value={meta?.selected_model || '—'} />
            <DetailRow label="Concentration / flux units" value="particles/m³ · particles/s" />
            <DetailRow
              label="Active contract mode"
              value={contractState.data?.active_mode || '—'}
            />
            <DetailRow label="Map geometry" value="Schematic (approximate coordinates, not GIS)" />
            <DetailRow label="Regulatory cutoffs" value="None supplied (no compliance claims)" />
          </div>

          <DataGate state={sourcesState} emptyMessage="Methodology text unavailable.">
            {(data) => (
              <ExplainBox title="Backend methodology notes">
                <pre className="jd-pre">{data.methodology}</pre>
              </ExplainBox>
            )}
          </DataGate>
        </Card>
      </div>

      <Card
        title="Feature availability contract"
        subtitle="Backend-declared prediction modes and variable lineage (/api/feature-contract)"
        className="jd-mb-16"
      >
        <DataGate state={contractState} emptyMessage="Feature availability contract unavailable.">
          {(contract) => (
            <>
              <div className="jd-tablewrap jd-mb-12">
                <table>
                  <thead>
                    <tr>
                      <th>Operating mode</th>
                      <th>Status</th>
                      <th>Description</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(contract.modes || {}).map(([name, spec]) => (
                      <tr key={name}>
                        <td>{name.replaceAll('_', ' ')}</td>
                        <td>
                          <Badge tone={spec.supported ? 'observed' : 'high'}>
                            {spec.supported ? 'Supported' : 'Not supported'}
                          </Badge>
                        </td>
                        <td className="jd-wrap-cell">{spec.description}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="jd-tablewrap jd-table-tall">
                <table>
                  <thead>
                    <tr>
                      <th>Model feature</th>
                      <th>Group</th>
                      <th>Source status</th>
                      <th>Availability</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(contract.features || {}).map(([name, spec]) => (
                      <tr key={name}>
                        <td>{name}</td>
                        <td>{spec.group}</td>
                        <td className="jd-wrap-cell">{spec.source_status}</td>
                        <td className="jd-wrap-cell">{spec.availability}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {contract.limitations && <p className="jd-smallnote">{contract.limitations}</p>}
            </>
          )}
        </DataGate>
      </Card>

      <div className="jd-grid jd-two">
        <Card
          title="Cell-level provenance counts"
          subtitle="Breakdown of source tags across dataset columns (/api/sources)"
        >
          <DataGate state={sourcesState} emptyMessage="Provenance counts unavailable.">
            {(data) => (
              <div className="jd-tablewrap jd-table-tall">
                <table>
                  <thead>
                    <tr>
                      <th>Field</th>
                      <th>Provenance category</th>
                      <th className="jd-numcell">Cells</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(data.counts || {}).flatMap(([field, counts]) =>
                      Object.entries(counts).map(([category, count]) => (
                        <tr key={`${field}-${category}`}>
                          <td>{field}</td>
                          <td>
                            <OriginBadge origin={category} />{' '}
                            <span className="jd-sub-inline">{category}</span>
                          </td>
                          <td className="jd-numcell">{fmtInt(count)}</td>
                        </tr>
                      )),
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </DataGate>
        </Card>

        <Card
          title="Published literature context"
          subtitle="Toxics Link Ganga surface-water observations (context only, not calibration data)"
        >
          <DataGate state={litState} emptyMessage="Published literature extract unavailable.">
            {(rows) => (
              <div className="jd-tablewrap jd-table-tall">
                <table>
                  <thead>
                    <tr>
                      <th>Site</th>
                      <th>Sample</th>
                      <th>Date</th>
                      <th className="jd-numcell">MP (particles/m³)</th>
                      <th>Source</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, idx) => (
                      <tr key={`${r.sample_id}-${idx}`}>
                        <td>{r.site_id}</td>
                        <td>{r.sample_id}</td>
                        <td>{r.sampling_date}</td>
                        <td className="jd-numcell">{r.mp_particles_m3}</td>
                        <td>
                          {r.source_url ? (
                            <a href={r.source_url} target="_blank" rel="noreferrer">
                              {r.source || 'Source'} ↗
                            </a>
                          ) : (
                            r.source || '—'
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </DataGate>
        </Card>
      </div>

      <Card
        title="Dataset & artifact downloads"
        subtitle="Direct downloads served by the FastAPI backend (/api/download)"
        className="jd-mb-16"
      >
        <div className="jd-btnrow">
          {DOWNLOAD_ARTIFACTS.map((item) => (
            <DownloadButton key={item.label} href={getDownloadUrl(item.kind)}>
              {item.label}
            </DownloadButton>
          ))}
        </div>
      </Card>

      <Card
        title="Backend API integration map"
        subtitle="Live endpoints powering each workspace section"
      >
        <div className="jd-tablewrap">
          <table>
            <thead>
              <tr>
                <th>Section</th>
                <th>Backend endpoints used</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {API_INTEGRATION_MAP.map(([section, eps, status]) => (
                <tr key={section}>
                  <td>
                    <strong>{section}</strong>
                  </td>
                  <td className="jd-wrap-cell">{eps}</td>
                  <td>
                    <Badge tone="observed">{status}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}

export function LiteraturePage({ meta }) {
  const litState = useApi(endpoints.literature())
  return (
    <div className="jd-page">
      <PageHeading
        title="Published literature context"
        subtitle="Published Ganga microplastic observation extracts supplied for scale context, not direct model calibration."
        scope={meta?.scope}
      />
      <Card
        title="Published evidence extracts"
        subtitle="Source: Toxics Link 2021 Table 2 (surface water)"
      >
        <DataGate state={litState} emptyMessage="No literature records available.">
          {(rows) => (
            <div className="jd-tablewrap">
              <table>
                <thead>
                  <tr>
                    {Object.keys(rows[0] || {}).map((k) => (
                      <th key={k}>{k.replaceAll('_', ' ')}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, idx) => (
                    <tr key={idx}>
                      {Object.entries(row).map(([k, val]) => (
                        <td key={k}>
                          {String(val ?? '').startsWith('http') ? (
                            <a href={String(val)} target="_blank" rel="noreferrer">
                              Source ↗
                            </a>
                          ) : (
                            String(val ?? '—')
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </DataGate>
      </Card>
    </div>
  )
}
