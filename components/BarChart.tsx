'use client'

import { useEffect, useRef, useState } from 'react'

export interface BarSeries {
  name: string
  color: string
  values: number[]
}

interface Props {
  labels: string[]
  series: BarSeries[]
  height?: number
  formatLabel?: (l: string) => string
  formatValue?: (v: number) => string
  stacked?: boolean
  ariaLabel: string
}

const PAD = { top: 14, right: 16, bottom: 26, left: 44 }
const GAP = 2

export default function BarChart({ labels, series, height = 220, formatLabel = l => l, formatValue = v => v.toLocaleString('he-IL'), stacked = false, ariaLabel }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(600)
  const [hover, setHover] = useState<number | null>(null)

  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(280, e.contentRect.width)))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])

  const n = labels.length
  const iw = width - PAD.left - PAD.right
  const ih = height - PAD.top - PAD.bottom
  const barW = Math.max(2, iw / n - GAP)
  const barX = (i: number) => PAD.left + i * (iw / n) + (iw / n - barW) / 2

  const totals = labels.map((_, i) =>
    stacked
      ? series.reduce((s, ser) => s + (ser.values[i] ?? 0), 0)
      : Math.max(...series.map(s => s.values[i] ?? 0))
  )
  const maxVal = Math.max(1, ...totals)

  const { step } = niceScale(maxVal)
  const ticks = Array.from({ length: Math.round(maxVal / step) + 1 }, (_, i) => i * step).filter(t => t <= maxVal + step)
  const y = (v: number) => PAD.top + ih - (v / maxVal) * ih
  const labelEvery = Math.max(1, Math.ceil(n / Math.floor(iw / 56)))

  const tipLeft = hover != null ? Math.min(Math.max(barX(hover) - 60, 0), width - 140) : 0

  return (
    <div ref={ref} className="relative w-full" dir="ltr">
      <svg width={width} height={height} role="img" aria-label={ariaLabel} className="block">
        {ticks.map(t => (
          <g key={t}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke="#1f2937" strokeWidth={1} />
            <text x={PAD.left - 6} y={y(t)} dy="0.32em" textAnchor="end" fontSize={10} fill="#9ca3af">{compact(t)}</text>
          </g>
        ))}
        {labels.map((l, i) => (i % labelEvery === 0 || i === n - 1) && (
          <text key={i} x={barX(i) + barW / 2} y={height - 8} textAnchor="middle" fontSize={10} fill="#9ca3af">{formatLabel(l)}</text>
        ))}
        {labels.map((_, i) => {
          if (stacked) {
            let base = 0
            return (
              <g key={i} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)}>
                {series.map(s => {
                  const v = s.values[i] ?? 0
                  const rh = Math.max(0, (v / maxVal) * ih)
                  const ry = PAD.top + ih - base * ih / maxVal - rh
                  base += v
                  return <rect key={s.name} x={barX(i)} y={ry} width={barW} height={rh} fill={s.color} opacity={hover === i ? 1 : 0.85} rx={1} />
                })}
              </g>
            )
          }
          const groupW = barW / series.length
          return (
            <g key={i} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)}>
              {series.map((s, si) => {
                const v = s.values[i] ?? 0
                const rh = Math.max(0, (v / maxVal) * ih)
                return <rect key={s.name} x={barX(i) + si * groupW + 1} y={y(v)} width={groupW - 2} height={rh} fill={s.color} opacity={hover === i ? 1 : 0.85} rx={1} />
              })}
            </g>
          )
        })}
      </svg>
      {hover != null && (
        <div className="pointer-events-none absolute top-0 rounded-lg border border-gray-700 bg-gray-900/95 px-3 py-2 text-xs shadow-lg"
          style={{ left: tipLeft, minWidth: 120 }} dir="rtl">
          <div className="mb-1 text-gray-400">{formatLabel(labels[hover])}</div>
          {series.map(s => (
            <div key={s.name} className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2 w-2 rounded-full" style={{ background: s.color }} />{s.name}
              </span>
              <span className="font-medium tabular-nums">{formatValue(s.values[hover!] ?? 0)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function niceScale(v: number) {
  const raw = Math.max(1, v / 4)
  const p = Math.pow(10, Math.floor(Math.log10(raw)))
  const step = [1, 2, 5, 10].map(m => m * p).find(s => s >= raw) ?? 10 * p
  return { step, max: step * Math.ceil(v / step) }
}

function compact(v: number) {
  if (v >= 1_000_000) return `${+(v / 1_000_000).toFixed(1)}M`
  if (v >= 1000) return `${+(v / 1000).toFixed(1)}K`
  return `${+v.toFixed(0)}`
}
