import { describeError } from '@/shared/api/errors'
import { Sheet, SheetHeader } from '@/shared/ui/molecules/Sheet'
import { EmptyState } from '@/shared/ui/molecules/Panel'
import { useLookups } from '../api/lookups'
import { useDeleteWithUndo, useHiddenTransactions, useTransaction, useTransactionGroup } from '../api/queries'
import { TransactionDetail } from './TransactionDetail'

interface TransactionDetailSheetProps {
  id: number
  onClose: () => void
  /** Opens the edit form (wired by the app to the capture sheet). */
  onEdit?: (id: number) => void
}

export function TransactionDetailSheet({ id, onClose, onEdit }: TransactionDetailSheetProps) {
  const transaction = useTransaction(id)
  const group = useTransactionGroup(transaction.data?.group_id)
  const { lookups } = useLookups()
  const deleteWithUndo = useDeleteWithUndo()
  const hidden = useHiddenTransactions()
  const data = transaction.data
  const members = data?.group_id ? (group.data ?? [data]) : data ? [data] : []

  if (hidden.has(id)) return null

  return (
    <Sheet label="Movimiento" onClose={onClose}>
      {data ? (
        <TransactionDetail
          members={members}
          lookups={lookups}
          onClose={onClose}
          onEdit={onEdit ? () => onEdit(data.id) : undefined}
          onDelete={() => {
            onClose()
            deleteWithUndo(data)
          }}
        />
      ) : (
        <>
          <SheetHeader onClose={onClose}>
            <h2>Movimiento</h2>
          </SheetHeader>
          <EmptyState>{transaction.error ? describeError(transaction.error) : 'Cargando…'}</EmptyState>
        </>
      )}
    </Sheet>
  )
}
