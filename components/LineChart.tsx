'use client'

import { useEffect, useRef, useState } from 'react'

export interface Series {
  name: string
  color: string
  values: (number | null)[]
  /** Values from this index on are drawn dashed (e.g. a forecast). */
  dashFrom?: number
}

interface Props {
  labels: string[]
  series: Series[]
  height?: number
  formatLabel?: (l: string) => string
  formatValue?: (v: number) => string
  ariaLabel: string
}

const PAD = { top: 14, right: 16, bottom: 26, left: 40 }

export default function LineChart({ labels, series, height = 220, formatLabel = l => l, formatValue = v => v.toLocaleString('he-IL'), ariaLabel }: Props) {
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
  const all = series.flatMap(s => s.values.filter((v): v is number => v != null))
  const { max, step } = niceScale(Math.max(1, ...all))
  const iw = width - PAD.left - PAD.right
  const ih = height - PAD.top - PAD.bottom
  const x = (i: number) => PAD.left + (n <= 1 ? iw / 2 : (i / (n - 1)) * iw)
  const y = (v: number) => PAD.top + ih - (v / max) * ih
  const ticks = Array.from({ length: Math.round(max / step) + 1 }, (_, i) => i * step)
  const labelEvery = Math.max(1, Math.ceil(n / Math.floor(iw / 64)))

  function path(vals: (number | null)[], from: number, to: number) {
    let d = '', pen = false
    for (let i = from; i <= to && i < vals.length; i++) {
      const v = vals[i]
      if (v == null) { pen = false; continue }
      d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`
      pen = true
    }
    return d
  }

  function onMove(e: React.PointerEvent<SVGRectElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    const px = e.clientX - r.left
    const i = n <= 1 ? 0 : Math.round((px / r.width) * (n - 1))
    setHover(Math.min(n - 1, Math.max(0, i)))
  }

  const tipLeft = hover != null ? Math.min(Math.max(x(hover) - 80, 0), width - 160) : 0

  return (
    <div ref={ref} className="relative w-full" dir="ltr">
      <svg width={width} height={height} role="img" aria-label={ariaLabel} className="block">
        {ticks.map(t => (
          <g key={t}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke="#1f2937" strokeWidth={1} />
            <text x={PAD.left - 6} y={y(t)} dy="0.32em" textAnchor="end" fontSize={10} fill="#9ca3af">
              {compact(t)}
            </text>
          </g>
        ))}
        {labels.map((l, i) => (i % labelEvery === 0 || i === n - 1) && (
          <text key={i} x={x(i)} y={height - 8} textAnchor="middle" fontSize={10} fill="#9ca3af">{formatLabel(l)}</text>
        ))}
        {series.map(s => {
          const split = s.dashFrom ?? n
          return (
            <g key={s.name}>
              <path d={path(s.values, 0, split)} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              {split < n && (
                <path d={path(s.values, Math.max(0, split - 1), n - 1)} fill="none" stroke={s.color} strokeWidth={2} strokeDasharray="5 4" strokeLinecap="round" />
              )}
            </g>
          )
        })}
        {hover != null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + ih} stroke="#6b7280" strokeWidth={1} />
            {series.map(s => s.values[hover] != null && (
              <circle key={s.name} cx={x(hover)} cy={y(s.values[hover]!)} r={4.5} fill={s.color} stroke="#111827" strokeWidth={2} />
            ))}
          </g>
        )}
        <rect x={PAD.left} y={PAD.top} width={iw} height={ih} fill="transparent"
          onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)} />
      </svg>
      {hover != null && (
        <div className="pointer-events-none absolute top-0 w-40 rounded-lg border border-gray-700 bg-gray-900/95 px-3 py-2 text-xs shadow-lg"
          style={{ left: tipLeft }} dir="rtl">
          <div className="mb-1 text-gray-400">{formatLabel(labels[hover])}</div>
          {series.map(s => s.values[hover] != null && (
            <div key={s.name} className="flex items-center justify-between gap-2 text-gray-100">
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2 w-2 rounded-full" style={{ background: s.color }} />{s.name}
              </span>
              <span className="font-medium tabular-nums">{formatValue(s.values[hover]!)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function Legend({ items }: { items: { name: string; color: string; dashed?: boolean }[] }) {
  return (
    <div className="flex flex-wrap gap-4 text-xs text-gray-300">
      {items.map(i => (
        <span key={i.name} className="flex items-center gap-1.5">
          <svg width="18" height="6"><line x1="1" x2="17" y1="3" y2="3" stroke={i.color} strokeWidth="2" strokeDasharray={i.dashed ? '4 3' : undefined} strokeLinecap="round" /></svg>
          {i.name}
        </span>
      ))}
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
  return `${+v.toFixed(1)}`
}
