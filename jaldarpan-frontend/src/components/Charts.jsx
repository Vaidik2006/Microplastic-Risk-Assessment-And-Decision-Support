import { useState } from 'react'
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts'
import { CHART_COLORS, fmt, fmtCompact, fmtSigned } from '../utils/format.js'
import { EmptyState, Legend } from './Ui.jsx'

const TOOLTIP_STYLE = {
  background: '#ffffff',
  border: '1px solid #cbd9e2',
  borderRadius: 7,
  color: '#18354a',
  fontSize: 12,
  boxShadow: '0 6px 18px rgba(19, 46, 69, 0.14)',
}

const TOOLTIP_LABEL_STYLE = {
  color: '#132e45',
  fontWeight: 700,
  marginBottom: 4,
}

export function TrendLineChart({
  data = [],
  xKey = 'week_start',
  yKey = 'mp_concentration_particles_m3',
  yLabel = 'particles/m³',
  seriesName = 'Simulated concentration',
  height = 240,
  color = '#078b8b',
  bandLowerKey,
  bandUpperKey,
  secondaryKey,
  secondaryName,
  secondaryColor = '#2276b6',
  xFormatter,
}) {
  if (!data.length) return <EmptyState message="No time-series points available for this selection." />

  const chartData =
    bandLowerKey && bandUpperKey
      ? data.map((row) => ({
          ...row,
          _bandRange:
            row[bandLowerKey] != null && row[bandUpperKey] != null
              ? [Number(row[bandLowerKey]), Number(row[bandUpperKey])]
              : null,
        }))
      : data

  return (
    <div className="jd-chart-wrap" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={chartData} margin={{ top: 10, right: 14, left: 0, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e3ebef" />
          <XAxis
            dataKey={xKey}
            tick={{ fontSize: 11, fill: '#62788b' }}
            tickFormatter={xFormatter || ((v) => (String(v).length === 10 ? String(v).slice(5) : v))}
            minTickGap={26}
          />
          <YAxis
            width={48}
            tick={{ fontSize: 11, fill: '#62788b' }}
            tickFormatter={(v) => fmtCompact(v, 2)}
          />
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            labelStyle={TOOLTIP_LABEL_STYLE}
            wrapperStyle={{ zIndex: 30 }}
            allowEscapeViewBox={{ x: true, y: true }}
            formatter={(val, name) => {
              if (Array.isArray(val)) return [`${fmt(val[0])} – ${fmt(val[1])} ${yLabel}`, name]
              return [`${fmt(val)} ${yLabel}`, name]
            }}
          />
          {bandLowerKey && bandUpperKey && (
            <Area
              type="monotone"
              dataKey="_bandRange"
              name="Nominal 90% interval"
              stroke="none"
              fill="#cce5ed"
              fillOpacity={0.75}
              isAnimationActive={false}
            />
          )}
          <Line
            type="monotone"
            dataKey={yKey}
            name={seriesName}
            stroke={color}
            strokeWidth={2.4}
            dot={data.length <= 14 ? { r: 3.2, fill: color, stroke: '#fff', strokeWidth: 1 } : false}
            activeDot={{ r: 5 }}
            isAnimationActive={false}
          />
          {secondaryKey && (
            <Line
              type="monotone"
              dataKey={secondaryKey}
              name={secondaryName || secondaryKey}
              stroke={secondaryColor}
              strokeWidth={1.8}
              strokeDasharray="4 4"
              dot={false}
              isAnimationActive={false}
            />
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

export function MultiSiteLineChart({ data = [], series = [], height = 260, selectedLocation }) {
  if (!data.length || !series.length) {
    return <EmptyState message="Multi-location historical series is unavailable." />
  }
  return (
    <div>
      <div className="jd-chart-wrap" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e3ebef" />
            <XAxis dataKey="year" tick={{ fontSize: 11, fill: '#62788b' }} />
            <YAxis width={44} tick={{ fontSize: 11, fill: '#62788b' }} tickFormatter={(v) => fmtCompact(v, 2)} />
            <Tooltip
              contentStyle={TOOLTIP_STYLE}
              labelStyle={TOOLTIP_LABEL_STYLE}
              wrapperStyle={{ zIndex: 30 }}
              allowEscapeViewBox={{ x: true, y: true }}
              formatter={(v, name) => [`${fmt(v)} particles/m³`, name]}
            />
            {series.map((name, idx) => {
              const isSelected = name === selectedLocation
              return (
                <Line
                  key={name}
                  type="monotone"
                  dataKey={name}
                  name={name}
                  stroke={CHART_COLORS[idx % CHART_COLORS.length]}
                  strokeWidth={isSelected ? 3 : 1.6}
                  strokeOpacity={selectedLocation && !isSelected ? 0.5 : 1}
                  dot={isSelected ? { r: 3.5 } : false}
                  isAnimationActive={false}
                />
              )
            })}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <Legend
        items={series.map((name, idx) => ({
          color: CHART_COLORS[idx % CHART_COLORS.length],
          label: name === selectedLocation ? `${name} (selected)` : name,
        }))}
      />
    </div>
  )
}

export function HorizontalBarList({
  items = [],
  unit = '',
  digits = 3,
  signed = false,
  onSelect,
  selectedKey,
  maxOverride,
}) {
  if (!items.length) return <EmptyState message="No values available to plot." />

  const maxAbs =
    maxOverride ||
    Math.max(
      ...items.map((item) => Math.abs(Number(item.value) || 0)),
      1e-9,
    )

  return (
    <div className="jd-hbar-list">
      {items.map((item) => {
        const val = Number(item.value) || 0
        const pct = Math.min(100, (Math.abs(val) / maxAbs) * 100)
        const isSelected = selectedKey && item.key === selectedKey
        const barColor = item.color || (val < 0 ? '#2276b6' : '#078b8b')

        const content = (
          <>
            <span className="jd-hbar-label" title={item.label}>
              {item.label}
            </span>
            {signed ? (
              <span className="jd-hbar-track jd-hbar-centered">
                <span
                  className="jd-hbar-fill"
                  style={{
                    width: `${pct / 2}%`,
                    left: val < 0 ? `${50 - pct / 2}%` : '50%',
                    background: barColor,
                  }}
                />
              </span>
            ) : (
              <span className="jd-hbar-track">
                <span
                  className="jd-hbar-fill"
                  style={{ width: `${Math.max(1.5, pct)}%`, background: barColor }}
                />
              </span>
            )}
            <b className="jd-hbar-val">
              {signed ? fmtSigned(val, digits) : fmt(val, digits)}
              {unit ? ` ${unit}` : ''}
            </b>
          </>
        )

        if (onSelect) {
          return (
            <button
              key={item.key || item.label}
              type="button"
              className={`jd-hbar-row is-clickable ${isSelected ? 'is-selected' : ''}`}
              onClick={() => onSelect(item)}
            >
              {content}
            </button>
          )
        }
        return (
          <div key={item.key || item.label} className="jd-hbar-row">
            {content}
          </div>
        )
      })}
    </div>
  )
}

export function VerticalBarChart({
  data = [],
  xKey = 'label',
  yKey = 'value',
  unit = '',
  height = 230,
  color = '#078b8b',
  highlightKey,
}) {
  if (!data.length) return <EmptyState message="No bar chart records available." />
  return (
    <div className="jd-chart-wrap" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e3ebef" />
          <XAxis dataKey={xKey} tick={{ fontSize: 11, fill: '#62788b' }} />
          <YAxis width={46} tick={{ fontSize: 11, fill: '#62788b' }} tickFormatter={(v) => fmtCompact(v, 2)} />
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            labelStyle={TOOLTIP_LABEL_STYLE}
            wrapperStyle={{ zIndex: 30 }}
            allowEscapeViewBox={{ x: true, y: true }}
            formatter={(v) => [`${fmt(v)}${unit ? ` ${unit}` : ''}`, 'Value']}
          />
          <Bar dataKey={yKey} radius={[4, 4, 0, 0]} isAnimationActive={false}>
            {data.map((entry, idx) => (
              <Cell
                key={entry[xKey] || idx}
                fill={
                  entry.color ||
                  (highlightKey && entry[xKey] === highlightKey ? '#078b8b' : color)
                }
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function CorrelationHeatmap({ labels = [], matrix = [], method = 'Pearson' }) {
  const [tip, setTip] = useState('')
  if (!labels.length || !matrix.length) {
    return <EmptyState message="Correlation matrix unavailable from the API." />
  }

  const shortLabel = (str) =>
    String(str)
      .replace('Microplastic concentration', 'MP conc.')
      .replace('Untreated sewage', 'Sewage')
      .replace('Industrial discharge', 'Industry')
      .replace('Population density', 'Pop. dens.')
      .replace('River discharge', 'Discharge')
      .replace('Rainfall total', 'Rainfall')
      .replace('Dissolved oxygen', 'DO')
      .replace('Water temperature', 'Water T.')
      .replace('Air temperature', 'Air T.')
      .replace('Solar radiation daily mean', 'Solar')
      .replace('Conductivity', 'Cond.')
      .replace('Dissolved solids', 'TDS')
      .replace('Flow velocity', 'Velocity')
      .slice(0, 12)

  return (
    <div>
      <div className="jd-heat-scroll">
        <div
          className="jd-heat"
          style={{ gridTemplateColumns: `76px repeat(${labels.length}, minmax(38px, 1fr))` }}
        >
          <span />
          {labels.map((lbl, idx) => (
            <span key={`col-${idx}`} className="jd-heat-label" title={lbl}>
              {shortLabel(lbl)}
            </span>
          ))}
          {matrix.map((row, i) => (
            <div key={`row-${i}`} className="jd-heat-row-contents">
              <span className="jd-heat-label jd-heat-rowlabel" title={labels[i]}>
                {shortLabel(labels[i])}
              </span>
              {row.map((val, j) => {
                const num = val == null ? null : Number(val)
                const bg =
                  num == null
                    ? '#edf2f5'
                    : num < 0
                      ? `rgba(34, 118, 182, ${Math.min(0.9, Math.abs(num) * 0.8 + 0.08)})`
                      : `rgba(204, 87, 82, ${Math.min(0.9, Math.abs(num) * 0.8 + 0.08)})`
                const fg = num != null && Math.abs(num) > 0.55 ? '#ffffff' : '#18354a'
                return (
                  <span
                    key={`cell-${i}-${j}`}
                    className="jd-heat-cell"
                    style={{ background: bg, color: fg }}
                    onMouseEnter={() =>
                      setTip(
                        `${method} r (${labels[i]} vs ${labels[j]}): ${
                          num == null ? 'n/a' : num.toFixed(3)
                        }`,
                      )
                    }
                    onMouseLeave={() => setTip('')}
                    title={`${labels[i]} / ${labels[j]}: ${num == null ? 'n/a' : num.toFixed(3)}`}
                  >
                    {num == null ? '—' : num.toFixed(2)}
                  </span>
                )
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="jd-heat-foot">
        <Legend
          items={[
            { color: '#2276b6', label: 'Negative association' },
            { color: '#edf2f5', label: 'Near zero' },
            { color: '#cc5752', label: 'Positive association' },
          ]}
        />
        {tip && <span className="jd-heat-tip">{tip}</span>}
      </div>
    </div>
  )
}

export function SeasonalBoxPlot({ stats = [] }) {
  const [hovered, setHovered] = useState(null)
  if (!stats.length) {
    return <EmptyState message="Insufficient weekly records to compute seasonal boxplots." />
  }

  const maxVal = Math.max(...stats.map((s) => s.max), 0.1) * 1.12
  const W = 540
  const H = 230
  const L = 46
  const R = 18
  const T = 18
  const B = 32
  const y = (v) => H - B - (v / maxVal) * (H - T - B)
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => maxVal * f)

  return (
    <div className="jd-svg-box">
      <svg viewBox={`0 0 ${W} ${H}`} className="jd-svg-chart" role="img" aria-label="Seasonal simulated concentration boxplots">
        <text x={L} y="12" className="jd-svg-axis-title">
          particles/m³ (weekly simulated distribution)
        </text>
        {ticks.map((v, idx) => (
          <g key={idx}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#e3ebef" strokeWidth="1" />
            <text x={L - 8} y={y(v) + 4} textAnchor="end" className="jd-svg-tick">
              {v.toFixed(2)}
            </text>
          </g>
        ))}
        {stats.map((s, idx) => {
          const step = (W - L - R) / stats.length
          const cx = L + step * idx + step / 2
          const boxW = Math.min(54, step * 0.45)
          return (
            <g
              key={s.season}
              className="jd-svg-interactive"
              onMouseEnter={() => setHovered(s)}
              onMouseLeave={() => setHovered(null)}
            >
              <line x1={cx} x2={cx} y1={y(s.min)} y2={y(s.max)} stroke="#3c6b80" strokeWidth="1.5" />
              <line x1={cx - 12} x2={cx + 12} y1={y(s.min)} y2={y(s.min)} stroke="#3c6b80" strokeWidth="1.5" />
              <line x1={cx - 12} x2={cx + 12} y1={y(s.max)} y2={y(s.max)} stroke="#3c6b80" strokeWidth="1.5" />
              <rect
                x={cx - boxW / 2}
                y={y(s.q3)}
                width={boxW}
                height={Math.max(2, y(s.q1) - y(s.q3))}
                fill="#c5e5e7"
                stroke="#078b8b"
                strokeWidth="1.5"
                rx="3"
              />
              <line
                x1={cx - boxW / 2}
                x2={cx + boxW / 2}
                y1={y(s.median)}
                y2={y(s.median)}
                stroke="#066d70"
                strokeWidth="2.5"
              />
              <text x={cx} y={H - 12} textAnchor="middle" className="jd-svg-tick">
                {s.season}
              </text>
            </g>
          )
        })}
      </svg>
      <div className="jd-smallnote">
        {hovered
          ? `${hovered.season} (n=${hovered.n} weeks): min ${fmt(hovered.min)}, Q1 ${fmt(hovered.q1)}, median ${fmt(hovered.median)}, Q3 ${fmt(hovered.q3)}, max ${fmt(hovered.max)} particles/m³`
          : 'Hover a box to inspect weekly quantiles (min, Q1, median, Q3, max) for the selected location and year.'}
      </div>
    </div>
  )
}

export function DiagnosticScatterChart({
  data = [],
  xKey,
  yKey,
  xLabel,
  yLabel,
  mode = 'parity',
  height = 240,
}) {
  if (!data.length) return <EmptyState message="No evaluation points match this filter." />

  const xs = data.map((d) => Number(d[xKey])).filter(Number.isFinite)
  const ys = data.map((d) => Number(d[yKey])).filter(Number.isFinite)
  const maxAxis = Math.ceil(Math.max(...xs, ...ys, 1) * 10) / 10

  return (
    <div className="jd-chart-wrap" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <ScatterChart margin={{ top: 12, right: 16, left: 2, bottom: 18 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e3ebef" />
          <XAxis
            type="number"
            dataKey={xKey}
            name={xLabel}
            domain={mode === 'parity' ? [0, maxAxis] : ['auto', 'auto']}
            tick={{ fontSize: 11, fill: '#62788b' }}
            label={{ value: xLabel, position: 'insideBottom', offset: -10, fontSize: 11, fill: '#62788b' }}
          />
          <YAxis
            type="number"
            dataKey={yKey}
            name={yLabel}
            width={46}
            domain={mode === 'parity' ? [0, maxAxis] : ['auto', 'auto']}
            tick={{ fontSize: 11, fill: '#62788b' }}
          />
          <ZAxis range={[22, 22]} />
          <Tooltip
            cursor={{ strokeDasharray: '3 3' }}
            contentStyle={TOOLTIP_STYLE}
            labelStyle={TOOLTIP_LABEL_STYLE}
            wrapperStyle={{ zIndex: 30 }}
            allowEscapeViewBox={{ x: true, y: true }}
            formatter={(val, name) => [fmt(val), name]}
            labelFormatter={(_, payload) => {
              const p = payload?.[0]?.payload
              return p ? `${p.location} · ${p.week_start} (${p.season})` : ''
            }}
          />
          {mode === 'parity' ? (
            <ReferenceLine
              segment={[
                { x: 0, y: 0 },
                { x: maxAxis, y: maxAxis },
              ]}
              stroke="#8ea3b0"
              strokeDasharray="5 4"
            />
          ) : (
            <ReferenceLine y={0} stroke="#8ea3b0" strokeDasharray="5 4" />
          )}
          <Scatter data={data} fill="#078b8b" fillOpacity={0.62} isAnimationActive={false} />
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  )
}

export function ShapWaterfallChart({ expectedValue, prediction, contributions = [] }) {
  const [hovered, setHovered] = useState(null)
  if (!contributions.length || expectedValue == null || prediction == null) {
    return <EmptyState message="Run a local explanation to inspect SHAP waterfall contributions." />
  }

  const top = contributions.slice(0, 6)
  const restSum = contributions.slice(6).reduce((acc, item) => acc + Number(item.shap || 0), 0)

  const steps = [{ label: 'Reference E[f(x)]', start: 0, end: expectedValue, delta: expectedValue, color: '#7b92a3', kind: 'base' }]
  let running = expectedValue
  for (const item of top) {
    const delta = Number(item.shap || 0)
    steps.push({
      label: item.label || item.feature,
      start: running,
      end: running + delta,
      delta,
      value: item.value,
      color: delta >= 0 ? '#cc5752' : '#28866b',
      kind: 'step',
    })
    running += delta
  }
  if (Math.abs(restSum) > 1e-6) {
    steps.push({
      label: `Other features (${contributions.length - 6})`,
      start: running,
      end: running + restSum,
      delta: restSum,
      color: restSum >= 0 ? '#d9847f' : '#58a88f',
      kind: 'step',
    })
    running += restSum
  }
  steps.push({ label: 'Model estimate', start: 0, end: prediction, delta: prediction, color: '#078b8b', kind: 'final' })

  const allVals = steps.flatMap((s) => [s.start, s.end])
  const minVal = Math.min(0, ...allVals)
  const maxVal = Math.max(...allVals, 0.1) * 1.15
  const W = 560
  const rowH = 30
  const H = steps.length * rowH + 22
  const L = 162
  const R = 64
  const scaleX = (v) => L + ((v - minVal) / (maxVal - minVal || 1)) * (W - L - R)

  return (
    <div className="jd-svg-box">
      <svg viewBox={`0 0 ${W} ${H}`} className="jd-svg-chart" role="img" aria-label="Local SHAP waterfall contribution chart">
        {steps.map((s, idx) => {
          const y = 10 + idx * rowH
          const x1 = scaleX(Math.min(s.start, s.end))
          const x2 = scaleX(Math.max(s.start, s.end))
          const w = Math.max(2, x2 - x1)
          return (
            <g
              key={`${s.label}-${idx}`}
              className="jd-svg-interactive"
              onMouseEnter={() => setHovered(s)}
              onMouseLeave={() => setHovered(null)}
            >
              <text x={L - 8} y={y + 14} textAnchor="end" className="jd-svg-tick">
                {s.label.length > 22 ? `${s.label.slice(0, 21)}…` : s.label}
              </text>
              <rect x={x1} y={y + 2} width={w} height="17" rx="3" fill={s.color} />
              <text x={x2 + 6} y={y + 14} className="jd-svg-val">
                {s.kind === 'step' ? fmtSigned(s.delta, 3) : fmt(s.end, 3)}
              </text>
            </g>
          )
        })}
      </svg>
      <div className="jd-smallnote">
        {hovered
          ? `${hovered.label}: ${
              hovered.kind === 'step'
                ? `${fmtSigned(hovered.delta, 4)} particles/m³ contribution${
                    hovered.value != null ? ` (input: ${fmtCompact(hovered.value, 2)})` : ''
                  }`
                : `${fmt(hovered.end, 4)} particles/m³`
            }`
          : 'Positive (coral) pushes the model estimate above its reference output; negative (green) pulls it down.'}
      </div>
    </div>
  )
}

export function ShapBeeswarmChart({ beeswarm = [], maxFeatures = 8 }) {
  const [hovered, setHovered] = useState(null)
  if (!beeswarm.length) return <EmptyState message="Global SHAP beeswarm data is unavailable." />

  const ranked = [...beeswarm]
    .map((entry) => ({
      ...entry,
      meanAbs:
        entry.points?.length
          ? entry.points.reduce((sum, pt) => sum + Math.abs(Number(pt.shap || 0)), 0) / entry.points.length
          : 0,
    }))
    .sort((a, b) => b.meanAbs - a.meanAbs)
    .slice(0, maxFeatures)

  const allShap = ranked.flatMap((r) => (r.points || []).map((p) => Number(p.shap || 0)))
  const bound = Math.max(...allShap.map(Math.abs), 0.1) * 1.1
  const W = 560
  const rowH = 31
  const H = ranked.length * rowH + 38
  const L = 152
  const R = 20
  const scaleX = (v) => L + ((v + bound) / (2 * bound)) * (W - L - R)
  const zeroX = scaleX(0)

  return (
    <div className="jd-svg-box">
      <svg viewBox={`0 0 ${W} ${H}`} className="jd-svg-chart" role="img" aria-label="Global SHAP beeswarm distribution">
        <line x1={zeroX} x2={zeroX} y1={8} y2={H - 28} stroke="#9fb3bf" strokeDasharray="3 3" />
        {ranked.map((entry, idx) => {
          const cyBase = 22 + idx * rowH
          const vals = (entry.points || []).map((p) => Number(p.value))
          const minV = Math.min(...vals)
          const maxV = Math.max(...vals)
          return (
            <g key={entry.feature}>
              <line x1={L} x2={W - R} y1={cyBase} y2={cyBase} stroke="#eef3f5" strokeWidth="1" />
              <text x={L - 8} y={cyBase + 4} textAnchor="end" className="jd-svg-tick">
                {entry.label.length > 20 ? `${entry.label.slice(0, 19)}…` : entry.label}
              </text>
              {(entry.points || []).map((pt, pIdx) => {
                const norm = maxV > minV ? (Number(pt.value) - minV) / (maxV - minV) : 0.5
                // Deterministic jitter so points don't jump on re-render
                const jitter = ((pIdx * 17) % 13 - 6) * 1.4
                const color = norm > 0.65 ? '#cc5752' : norm < 0.35 ? '#2276b6' : '#7b6ba6'
                return (
                  <circle
                    key={pIdx}
                    cx={scaleX(Number(pt.shap || 0))}
                    cy={cyBase + jitter}
                    r="3.1"
                    fill={color}
                    fillOpacity="0.72"
                    className="jd-svg-interactive"
                    onMouseEnter={() =>
                      setHovered({ label: entry.label, shap: pt.shap, value: pt.value })
                    }
                    onMouseLeave={() => setHovered(null)}
                  />
                )
              })}
            </g>
          )
        })}
        <text x={zeroX} y={H - 8} textAnchor="middle" className="jd-svg-axis-title">
          SHAP contribution (particles/m³) · 0 line centered
        </text>
      </svg>
      <Legend
        items={[
          { color: '#2276b6', label: 'Lower feature value' },
          { color: '#7b6ba6', label: 'Mid feature value' },
          { color: '#cc5752', label: 'Higher feature value' },
        ]}
      />
      {hovered && (
        <div className="jd-smallnote">
          {hovered.label}: input {fmtCompact(hovered.value, 2)} → SHAP {fmtSigned(hovered.shap, 4)} particles/m³
        </div>
      )}
    </div>
  )
}

export function AleCurveChart({ points = [], featureLabel = 'Feature', height = 240 }) {
  if (!points.length) {
    return <EmptyState message="ALE curve is unavailable for this feature (constant or empty)." />
  }
  return (
    <div className="jd-chart-wrap" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 10, right: 16, left: 0, bottom: 16 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e3ebef" />
          <XAxis
            dataKey="x"
            type="number"
            domain={['auto', 'auto']}
            tick={{ fontSize: 11, fill: '#62788b' }}
            tickFormatter={(v) => fmtCompact(v, 1)}
            label={{ value: featureLabel, position: 'insideBottom', offset: -10, fontSize: 11, fill: '#62788b' }}
          />
          <YAxis
            width={48}
            tick={{ fontSize: 11, fill: '#62788b' }}
            tickFormatter={(v) => fmtSigned(v, 2)}
          />
          <ReferenceLine y={0} stroke="#8ea3b0" strokeDasharray="4 4" />
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            labelStyle={TOOLTIP_LABEL_STYLE}
            wrapperStyle={{ zIndex: 30 }}
            allowEscapeViewBox={{ x: true, y: true }}
            labelFormatter={(_, payload) => {
              const p = payload?.[0]?.payload
              return p
                ? `Bin ${fmtCompact(p.lower, 2)} – ${fmtCompact(p.upper, 2)} (n=${p.n})`
                : ''
            }}
            formatter={(val) => [`${fmtSigned(val, 4)} particles/m³`, 'Centered ALE effect']}
          />
          <Line
            type="monotone"
            dataKey="effect"
            stroke="#078b8b"
            strokeWidth={2.6}
            dot={{ r: 3.5, fill: '#078b8b', stroke: '#fff', strokeWidth: 1.5 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
