'use client'

import { useState } from 'react'

interface Cell { weekday: number; hour: number; value: number }

interface Props {
  data: Cell[]
  color: string
  formatValue?: (v: number) => string
  ariaLabel: string
}

const DAYS = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳']
const HOURS = Array.from({ length: 24 }, (_, i) => i)

export default function Heatmap({ data, color, formatValue = v => v.toLocaleString('he-IL'), ariaLabel }: Props) {
  const [hover, setHover] = useState<{ weekday: number; hour: number } | null>(null)

  const map = new Map<string, number>()
  for (const c of data) map.set(`${c.weekday}:${c.hour}`, c.value)
  const maxVal = Math.max(1, ...data.map(c => c.value))

  function alpha(v: number) { return Math.max(0.05, v / maxVal) }

  const hoverVal = hover ? (map.get(`${hover.weekday}:${hover.hour}`) ?? 0) : 0

  return (
    <div role="img" aria-label={ariaLabel} className="w-full overflow-x-auto">
      <div className="min-w-[480px]">
        {/* Hour labels */}
        <div className="flex mr-8 mb-1">
          {[0, 3, 6, 9, 12, 15, 18, 21].map(h => (
            <div key={h} className="text-[10px] text-gray-500" style={{ flex: `0 0 ${3/24*100}%`, textAlign: 'center' }}>{h}:00</div>
          ))}
        </div>
        {/* Grid */}
        {[0, 1, 2, 3, 4, 5, 6].map(wd => (
          <div key={wd} className="flex items-center mb-0.5">
            <div className="text-[10px] text-gray-500 w-8 shrink-0 text-left">{DAYS[wd]}</div>
            <div className="flex flex-1 gap-px">
              {HOURS.map(h => {
                const v = map.get(`${wd}:${h}`) ?? 0
                const isHover = hover?.weekday === wd && hover?.hour === h
                return (
                  <div
                    key={h}
                    className="flex-1 aspect-square rounded-sm cursor-default relative"
                    style={{ background: color, opacity: alpha(v), outline: isHover ? `1px solid ${color}` : undefined }}
                    onPointerEnter={() => setHover({ weekday: wd, hour: h })}
                    onPointerLeave={() => setHover(null)}
                    title={`${DAYS[wd]} ${h}:00 — ${formatValue(v)}`}
                  />
                )
              })}
            </div>
          </div>
        ))}
        {hover && (
          <div className="mt-2 text-xs text-gray-400 text-center">
            {DAYS[hover.weekday]} {hover.hour}:00–{hover.hour + 1}:00 — <span className="text-white font-medium">{formatValue(hoverVal)}</span>
          </div>
        )}
      </div>
    </div>
  )
}
