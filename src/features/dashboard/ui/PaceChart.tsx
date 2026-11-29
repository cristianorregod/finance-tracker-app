import { useRef } from 'react'
import { addDays, formatDayMonth, type ISODate } from '@/shared/lib/dates'
import { formatShort, type Minor } from '@/shared/lib/money'
import { useElementSize } from '@/shared/hooks/useElementSize'
import styles from './Dashboard.module.css'

interface PaceChartProps {
  /** Cumulative spending of this period, index = day (0 = before it starts), up to today. */
  current: Minor[]
  /**
   * What it is measured against, index = day: the planned pace of the budget, or last month's
   * cumulative spending.
   */
  reference: Minor[]
  /** "budget": the reference is the plan, drawn with the budget as a ceiling. */
  mode: 'budget' | 'month'
  /** Days in the period (the x axis). */
  days: number
  startsOn: ISODate
}

const EMPHASIS = { fill: 'var(--ink)', fontWeight: 700 }

/**
 * The period as a metro line: cumulative spending so far (thick blue) against the planned pace
 * of the budget, or against last month when there is no budget (dashed), with today as a
 * station. Ported from the prototype's pace chart.
 */
export function PaceChart({ current, reference, mode, days, startsOn }: PaceChartProps) {
  const ref = useRef<HTMLDivElement>(null)
  const { width: W, height: H } = useElementSize(ref)
  const today = current.length - 1
  const spent = current[today] ?? 0n
  const referenceEnd = Math.min(reference.length - 1, days)
  const referenceTotal = reference[referenceEnd] ?? 0n
  const plannedToday = reference[Math.min(today, referenceEnd)] ?? 0n
  const label =
    mode === 'budget'
      ? `Gasto acumulado del periodo frente al ritmo planeado: ${formatShort(spent)} hoy, ${formatShort(plannedToday)} planeado a hoy, ${formatShort(referenceTotal)} de presupuesto`
      : `Gasto acumulado de este mes frente al mes pasado: ${formatShort(spent)} hoy, ${formatShort(referenceTotal)} el mes pasado`

  let chart = null
  if (W > 0 && H > 0) {
    const narrow = W < 520
    const L = 4
    const R = narrow ? 74 : 100
    const T = 26
    const B = 28
    const max = Math.max(Number(spent), Number(referenceTotal), 1) * 1.1
    const x = (d: number) => L + ((d - 1) / Math.max(1, days - 1)) * (W - L - R)
    const y = (v: Minor) => H - B - (Number(v) / max) * (H - T - B)
    const line = (series: Minor[], until: number) => {
      const points = [`${x(1).toFixed(1)},${y(0n).toFixed(1)}`]
      for (let d = 1; d <= until; d += 1) points.push(`${x(d).toFixed(1)},${y(series[d] ?? 0n).toFixed(1)}`)
      return points.join(' ')
    }
    const ticks = (narrow ? [1, 15, days] : [1, 8, 15, 22, days]).filter((d, i, all) => d <= days && all.indexOf(d) === i)
    chart = (
      <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        {days > 15 ? (
          <>
            <line x1={x(15)} x2={x(15)} y1={T} y2={H - B} stroke="var(--line)" strokeWidth="2" />
            <text x={x(15) + 6} y={H - B - 8}>
              Quincena
            </text>
          </>
        ) : null}
        {mode === 'budget' ? (
          <line x1={L} x2={x(days)} y1={y(referenceTotal)} y2={y(referenceTotal)} stroke="var(--mute)" strokeWidth="1" />
        ) : null}
        {referenceEnd > 0 ? (
          <>
            <polyline points={line(reference, referenceEnd)} fill="none" stroke="var(--mute)" strokeWidth="2" strokeDasharray="5 5" />
            <text x={x(referenceEnd) + 8} y={y(referenceTotal) + 4} style={EMPHASIS}>
              {formatShort(referenceTotal)}
            </text>
            <text x={x(referenceEnd) + 8} y={y(referenceTotal) + 20}>
              {mode === 'budget' ? 'presupuesto' : 'mes pasado'}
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
            {formatDayMonth(addDays(startsOn, d - 1))}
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
