import type { Account, NetWorth } from '@/shared/api/types'
import { BASE_CURRENCY, formatShort, toMinor } from '@/shared/lib/money'
import { Legend, StackBar } from '@/shared/ui/molecules/StackBar'
import { accountColor } from '../model/accounts'
import styles from './Accounts.module.css'

interface NetWorthBarsProps {
  netWorth: NetWorth
  accounts: Account[]
}

/** Assets and card debt as two metro bars on the same scale. */
export function NetWorthBars({ netWorth, accounts }: NetWorthBarsProps) {
  const colorOf = new Map(accounts.map((account) => [account.id, accountColor(account)]))
  const assets = toMinor(netWorth.assets, BASE_CURRENCY)
  const liabilities = toMinor(netWorth.liabilities, BASE_CURRENCY)
  const scale = Number(assets > -liabilities ? assets : -liabilities) || 1
  const lines = netWorth.accounts.map((line) => ({
    line,
    value: toMinor(line.balance_base, BASE_CURRENCY),
    color: colorOf.get(line.account_id) ?? 'var(--mute)',
  }))
  const segments = (kind: 'asset' | 'liability') =>
    lines
      .filter(({ line }) => line.kind === kind)
      .map(({ line, value, color }) => ({
        key: line.account_id,
        label: line.name,
        color,
        ratio: Math.max(0, Number(kind === 'asset' ? value : -value)) / scale,
      }))

  return (
    <>
      <div className={styles.wbar}>
        <span>Activos</span>
        <StackBar segments={segments('asset')} label="Activos por cuenta" />
        <span className={styles.figure}>{formatShort(assets)}</span>
      </div>
      <div className={styles.wbar}>
        <span>Tarjetas</span>
        <StackBar segments={segments('liability')} label="Deuda de tarjetas por cuenta" />
        <span className={styles.figure}>{formatShort(liabilities)}</span>
      </div>
      <Legend
        items={lines.map(({ line, color }) => ({ key: line.account_id, label: line.name, color }))}
      />
    </>
  )
}
