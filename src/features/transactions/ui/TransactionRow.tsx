import { formatMoney } from '@/shared/lib/money'
import { Amount } from '@/shared/ui/atoms/Amount'
import { Station } from '@/shared/ui/atoms/Station'
import { ListRow } from '@/shared/ui/molecules/ListRow'
import type { MovementItem } from '../model/grouping'
import { describeItem, type Lookups } from '../model/present'

interface TransactionRowProps {
  item: MovementItem
  lookups: Lookups
  onOpen: (item: MovementItem) => void
}

export function TransactionRow({ item, lookups, onOpen }: TransactionRowProps) {
  const view = describeItem(item, lookups)
  const secondary = view.amount.secondary
  return (
    <ListRow
      onClick={() => onOpen(item)}
      leading={<Station color={view.station.color} color2={view.station.color2} variant={view.station.variant} />}
      title={view.title}
      meta={view.meta}
      trailing={
        <Amount
          minor={view.amount.minor}
          currency={view.amount.currency}
          sign={view.amount.sign}
          tone={view.amount.tone}
          secondary={
            secondary ? `${secondary.approx ? '≈ ' : ''}${formatMoney(secondary.minor, secondary.currency)}` : undefined
          }
        />
      }
    />
  )
}
