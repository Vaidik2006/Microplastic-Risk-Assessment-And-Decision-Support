const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api'

export const endpoints = {
  health: () => '/health',
  meta: () => '/meta',
  sites: () => '/sites',
  overview: (year) => `/overview/${encodeURIComponent(year)}`,
  history: (siteId, year) => `/history/${encodeURIComponent(siteId)}/${encodeURIComponent(year)}`,
  analytics: () => '/analytics',
  scenario: () => '/scenario',
  globalExplain: () => '/explain/global',
  metrics: () => '/metrics',
  evaluation: () => '/evaluation',
  sources: () => '/sources',
  literature: () => '/literature',
  featureContract: () => '/feature-contract',
  heatmaps: (siteId) => `/heatmaps${siteId ? `?site_id=${encodeURIComponent(siteId)}` : ''}`,
  ale: (feature) => `/ale/${encodeURIComponent(feature)}`,
  downloadKind: (kind) => `/download/${encodeURIComponent(kind)}`,
  report: () => '/report',
  download: () => '/download',
}

export async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  })

  if (!response.ok) {
    const body = await response.text().catch(() => '')
    let message = body
    try {
      const parsed = JSON.parse(body)
      message = typeof parsed.detail === 'string' ? parsed.detail : body
    } catch {
      // Keep plain text backend error bodies readable.
    }
    throw new Error(message || `Request failed (${response.status})`)
  }

  return response.status === 204 ? null : response.json()
}

export async function getApiStatus() {
  try {
    const health = await apiRequest(endpoints.health())
    return { online: true, health }
  } catch (error) {
    return { online: false, error: error.message }
  }
}

export async function downloadReportPdf(payload) {
  const response = await fetch(`${API_BASE}${endpoints.report()}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    const body = await response.text().catch(() => '')
    let message = body
    try {
      const parsed = JSON.parse(body)
      message = typeof parsed.detail === 'string' ? parsed.detail : body
    } catch {
      // Keep plain text backend error bodies readable.
    }
    throw new Error(message || `Report request failed (${response.status})`)
  }

  return response.blob()
}

export function getDownloadUrl(kind) {
  return `${API_BASE}${kind ? endpoints.downloadKind(kind) : endpoints.download()}`
}
