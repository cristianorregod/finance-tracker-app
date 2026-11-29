import { useRef } from 'react'
import { formatMonthShort, type ISODate } from '@/shared/lib/dates'
import { formatShort, type Minor } from '@/shared/lib/money'
import { useElementSize } from '@/shared/hooks/useElementSize'
import styles from './Dashboard.module.css'

interface PaceChartProps {
  /** Cumulative spending of this month, index = day (0 = start), up to today. */
  current: Minor[]
  /** Cumulative spending of last month, for the whole month. */
  previous: Minor[]
  days: number
  monthStart: ISODate
}

const EMPHASIS = { fill: 'var(--ink)', fontWeight: 700 }

/**
 * The month as a metro line: cumulative spending so far (thick blue) against last month's
 * pace (dashed), with today as a station. Ported from the prototype's pace chart, which
 * compared against a budget; budgets arrive in a later phase.
 */
export function PaceChart({ current, previous, days, monthStart }: PaceChartProps) {
  const ref = useRef<HTMLDivElement>(null)
  const { width: W, height: H } = useElementSize(ref)
  const month = formatMonthShort(monthStart)
  const today = current.length - 1
  const spent = current[today] ?? 0n
  const previousEnd = Math.min(previous.length - 1, days)
  const previousTotal = previous[previousEnd] ?? 0n
  const label = `Gasto acumulado de este mes frente al mes pasado: ${formatShort(spent)} hoy, ${formatShort(previousTotal)} el mes pasado`

  let chart = null
  if (W > 0 && H > 0) {
    const narrow = W < 520
    const L = 4
    const R = narrow ? 74 : 100
    const T = 26
    const B = 28
    const max = Math.max(Number(spent), Number(previousTotal), 1) * 1.1
    const x = (d: number) => L + ((d - 1) / Math.max(1, days - 1)) * (W - L - R)
    const y = (v: Minor) => H - B - (Number(v) / max) * (H - T - B)
    const line = (series: Minor[], until: number) => {
      const points = [`${x(1).toFixed(1)},${y(0n).toFixed(1)}`]
      for (let d = 1; d <= until; d += 1) points.push(`${x(d).toFixed(1)},${y(series[d] ?? 0n).toFixed(1)}`)
      return points.join(' ')
    }
    const ticks = (narrow ? [1, 15, days] : [1, 8, 15, 22, days]).filter((d, i, all) => all.indexOf(d) === i)
    chart = (
      <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        <line x1={x(15)} x2={x(15)} y1={T} y2={H - B} stroke="var(--line)" strokeWidth="2" />
        <text x={x(15) + 6} y={H - B - 8}>
          Quincena
        </text>
        {previousEnd > 0 ? (
          <>
            <polyline points={line(previous, previousEnd)} fill="none" stroke="var(--mute)" strokeWidth="2" strokeDasharray="5 5" />
            <text x={x(previousEnd) + 8} y={y(previousTotal) + 4} style={EMPHASIS}>
              {formatShort(previousTotal)}
            </text>
            <text x={x(previousEnd) + 8} y={y(previousTotal) + 20}>
              mes pasado
            </text>
          </>
        ) : null}
        {today >= 1 ? (
          <>
            <polyline
              points={line(current, today)}
              fill="none"
              stroke="var(--blue)"
              strokeWidth="6"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <circle cx={x(today)} cy={y(spent)} r="8" fill="var(--card)" stroke="var(--blue)" strokeWidth="4" />
            <text x={x(today) - 14} y={y(spent) - 14} textAnchor="end" style={EMPHASIS}>
              Hoy {formatShort(spent)}
            </text>
          </>
        ) : null}
        <line x1={L} x2={x(days)} y1={H - B} y2={H - B} stroke="var(--line)" strokeWidth="2" />
        {ticks.map((d) => (
          <text key={d} x={x(d)} y={H - 6} textAnchor={d === 1 ? 'start' : d === days ? 'end' : 'middle'}>
            {d} {month}
          </text>
        ))}
      </svg>
    )
  }

  return (
    <div ref={ref} className={styles.fig} role="img" aria-label={label}>
      {chart}
    </div>
  )
}
