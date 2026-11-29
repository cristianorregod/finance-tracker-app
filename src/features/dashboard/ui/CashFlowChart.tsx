import { useRef } from 'react'
import { formatMonthShort } from '@/shared/lib/dates'
import { formatShort } from '@/shared/lib/money'
import { useElementSize } from '@/shared/hooks/useElementSize'
import type { MonthFlow } from '../model/month'
import styles from './Dashboard.module.css'

const MINUS = '−'

/** Income (green) and expenses (ink) per month with the net on top; the current month is partial. */
export function CashFlowChart({ months }: { months: MonthFlow[] }) {
  const ref = useRef<HTMLDivElement>(null)
  const { width: W, height: H } = useElementSize(ref)
  const label = `Ingresos y gastos de ${months.length} meses`

  let chart = null
  if (W > 0 && H > 0 && months.length) {
    const T = 26
    const B = 28
    const n = months.length
    const gw = W / n
    const bw = Math.max(8, Math.min(30, gw * 0.3))
    const max = Math.max(1, ...months.flatMap((m) => [Number(m.income), Number(m.expenses)])) * 1.1
    const y = (v: bigint) => H - B - (Number(v) / max) * (H - T - B)
    chart = (
      <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        <line x1="0" x2={W} y1={H - B} y2={H - B} stroke="var(--line)" strokeWidth="2" />
        {months.map((m, k) => {
          const cx = gw * (k + 0.5)
          const partial = k === n - 1
          const opacity = partial ? 0.45 : undefined
          const top = y(m.income > m.expenses ? m.income : m.expenses)
          return (
            <g key={m.month}>
              <rect x={cx - bw - 2} y={y(m.income)} width={bw} height={H - B - y(m.income)} rx="3" fill="var(--green)" opacity={opacity} />
              <rect x={cx + 2} y={y(m.expenses)} width={bw} height={H - B - y(m.expenses)} rx="3" fill="var(--ink)" opacity={opacity} />
              <text
                x={cx}
                y={top - 8}
                textAnchor="middle"
                style={{ fill: m.net >= 0n ? 'var(--pos)' : 'var(--neg)', fontWeight: 700 }}
              >
                {m.net >= 0n ? '+' : MINUS}
                {formatShort(m.net < 0n ? -m.net : m.net)}
              </text>
              <text x={cx} y={H - 8} textAnchor="middle">
                {formatMonthShort(m.month)}
                {partial && gw > 90 ? ' (parcial)' : partial ? '*' : ''}
              </text>
            </g>
          )
        })}
      </svg>
    )
  }

  return (
    <div ref={ref} className={styles.fig} role="img" aria-label={label}>
      {chart}
    </div>
  )
}
