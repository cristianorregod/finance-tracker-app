import type { Account } from '@/shared/api/types'
import { BASE_CURRENCY, formatMoney } from '@/shared/lib/money'
import { Amount } from '@/shared/ui/atoms/Amount'
import { Station } from '@/shared/ui/atoms/Station'
import { ListRow } from '@/shared/ui/molecules/ListRow'
import { accountColor, accountMeta, balanceOf, baseBalanceOf } from '../model/accounts'

/** An account with its balance (and its value in pesos when it is in another currency). */
export function AccountRow({ account, meta }: { account: Account; meta?: string }) {
  const base = baseBalanceOf(account)
  const foreign = account.currency !== BASE_CURRENCY
  return (
    <ListRow
      to={`/cuentas/${account.id}`}
      leading={<Station color={accountColor(account)} />}
      title={account.name}
      meta={meta ?? accountMeta(account)}
      trailing={
        <Amount
          minor={balanceOf(account)}
          currency={account.currency}
          sign="auto"
          secondary={foreign && base !== null ? `≈ ${formatMoney(base, BASE_CURRENCY)}` : undefined}
        />
      }
    />
  )
}
