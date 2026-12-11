export const SEASONS = ['All seasons', 'Winter', 'Pre-monsoon', 'Monsoon', 'Post-monsoon']

export const CHART_COLORS = [
  '#078b8b',
  '#2276b6',
  '#c18a28',
  '#7b6ba6',
  '#cc5752',
  '#28866b',
  '#4e8ea5',
  '#8a7863',
]

export function fmt(value, digits = 3) {
  if (value == null || value === '' || !Number.isFinite(Number(value))) return '—'
  return Number(value).toLocaleString('en-IN', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
}

export function fmtCompact(value, digits = 1) {
  if (value == null || value === '' || !Number.isFinite(Number(value))) return '—'
  return Number(value).toLocaleString('en-IN', {
    maximumFractionDigits: digits,
  })
}

export function fmtInt(value) {
  if (value == null || value === '' || !Number.isFinite(Number(value))) return '—'
  return Math.round(Number(value)).toLocaleString('en-IN')
}

export function fmtSigned(value, digits = 3) {
  if (value == null || value === '' || !Number.isFinite(Number(value))) return '—'
  const num = Number(value)
  const prefix = num > 0 ? '+' : ''
  return `${prefix}${num.toFixed(digits)}`
}

export function fmtPct(value, digits = 1, signed = false) {
  if (value == null || value === '' || !Number.isFinite(Number(value))) return '—'
  const num = Number(value)
  const prefix = signed && num > 0 ? '+' : ''
  return `${prefix}${num.toFixed(digits)}%`
}

export function seasonFromWeekStart(weekStart) {
  const month = Number(String(weekStart || '').slice(5, 7))
  if ([12, 1, 2].includes(month)) return 'Winter'
  if ([3, 4, 5].includes(month)) return 'Pre-monsoon'
  if ([6, 7, 8, 9].includes(month)) return 'Monsoon'
  return 'Post-monsoon'
}

export function filterRowsBySeason(rows, season) {
  if (!Array.isArray(rows)) return []
  if (!season || season === 'All seasons') return rows
  return rows.filter((row) => {
    const rowSeason = row.season || seasonFromWeekStart(row.week_start)
    return rowSeason === season
  })
}

export function isOfflineError(error) {
  if (!error) return false
  if (error.offline) return true
  if (error instanceof TypeError) return true
  const msg = String(error.message || error)
  return /failed to fetch|networkerror|load failed|err_connection|network request failed/i.test(msg)
}

export function apiErrorMessage(error) {
  if (isOfflineError(error)) {
    return 'The backend API is offline or unreachable. Start the FastAPI server (uvicorn app:app) and retry.'
  }
  return error?.message || 'Unable to load data from the backend.'
}

export function quantile(sorted, q) {
  if (!sorted.length) return 0
  const pos = (sorted.length - 1) * q
  const base = Math.floor(pos)
  const rest = pos - base
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base])
  }
  return sorted[base]
}

export function computeSeasonalBoxStats(rows) {
  const order = ['Winter', 'Pre-monsoon', 'Monsoon', 'Post-monsoon']
  const buckets = Object.fromEntries(order.map((s) => [s, []]))
  for (const row of rows || []) {
    const s = seasonFromWeekStart(row.week_start)
    const val = Number(row.mp_concentration_particles_m3)
    if (Number.isFinite(val) && buckets[s]) buckets[s].push(val)
  }
  return order
    .map((season) => {
      const vals = buckets[season].sort((a, b) => a - b)
      if (!vals.length) return null
      return {
        season,
        n: vals.length,
        min: vals[0],
        q1: quantile(vals, 0.25),
        median: quantile(vals, 0.5),
        q3: quantile(vals, 0.75),
        max: vals[vals.length - 1],
      }
    })
    .filter(Boolean)
}

export function originCategory(origin) {
  if (!origin) return { label: 'Unavailable', tone: 'neutral' }
  const lower = String(origin).toLowerCase()
  if (lower.includes('observ')) return { label: 'Observed', tone: 'observed' }
  if (lower.includes('imput')) return { label: 'Imputed', tone: 'imputed' }
  if (lower.includes('nasa') || lower.includes('gridded')) return { label: 'Modelled', tone: 'modelled' }
  if (lower.includes('derived')) return { label: 'Derived', tone: 'derived' }
  if (lower.includes('synthetic')) return { label: 'Synthetic', tone: 'synthetic' }
  if (lower.includes('published')) return { label: 'Literature', tone: 'literature' }
  return { label: 'Noted', tone: 'neutral' }
}

/**
 * Relative visual tier within the displayed basin set — explicitly NOT a regulatory or health risk cutoff.
 */
export function relativeLevel(value, values) {
  const valid = (values || []).map(Number).filter(Number.isFinite).sort((a, b) => a - b)
  if (!valid.length || !Number.isFinite(Number(value))) {
    return { label: 'Unavailable', tone: 'neutral', color: '#62788b' }
  }
  const t1 = quantile(valid, 0.33)
  const t2 = quantile(valid, 0.67)
  const v = Number(value)
  if (v >= t2) return { label: 'Upper tertile', tone: 'high', color: '#cc5752' }
  if (v >= t1) return { label: 'Middle tertile', tone: 'moderate', color: '#c18a28' }
  return { label: 'Lower tertile', tone: 'low', color: '#28866b' }
}

export function getApiBase() {
  return import.meta.env.VITE_API_BASE_URL || '/api'
}
