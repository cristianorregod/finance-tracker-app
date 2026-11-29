import { useEffect } from 'react'
import type { EntryKind } from '@/features/quick-entry/model/draft'
import { type EntryRequest, EntrySheet } from '@/features/quick-entry/ui/EntrySheet'
import { flushPendingDeletes } from '@/features/transactions/api/queries'
import { TransactionDetailSheet } from '@/features/transactions/ui/TransactionDetailSheet'
import { useSheetParams } from '@/shared/hooks/useSheetParams'

const positiveId = (value: string | null): number | undefined => {
  const id = Number(value)
  return value && Number.isInteger(id) && id > 0 ? id : undefined
}

const ENTRY_SLUGS: Record<string, EntryKind> = {
  gasto: 'expense',
  ingreso: 'income',
  transferencia: 'transfer',
  devolucion: 'refund',
}

/** Read the capture sheet request from ?nuevo=gasto&hacia=…, ?pagar=<card> or ?editar=<id>. */
function entryRequest(params: URLSearchParams): EntryRequest | null {
  const editId = positiveId(params.get('editar'))
  if (editId) return { mode: 'edit', id: editId }
  const slug = params.get('nuevo')
  if (slug === null) return null
  const amount = params.get('monto')
  return {
    mode: 'create',
    kind: ENTRY_SLUGS[slug] ?? 'expense',
    fromId: positiveId(params.get('desde')),
    toId: positiveId(params.get('hacia')),
    amount: amount && /^\d+(\.\d{1,2})?$/.test(amount) ? amount : undefined,
    description: params.get('desc') ?? undefined,
    payCardId: positiveId(params.get('pagar')),
  }
}

/** Sheets opened through the URL, available on every signed-in route. */
export function AppSheets() {
  const { params, openSheet, closeSheet } = useSheetParams()
  const detailId = positiveId(params.get('tx'))
  const entry = entryRequest(params)

  // A pending delete must not be lost when the tab closes: commit it right away.
  useEffect(() => {
    window.addEventListener('pagehide', flushPendingDeletes)
    return () => window.removeEventListener('pagehide', flushPendingDeletes)
  }, [])

  if (entry) return <EntrySheet key={params.toString()} request={entry} onClose={closeSheet} />
  if (detailId) {
    return (
      <TransactionDetailSheet
        key={detailId}
        id={detailId}
        onClose={closeSheet}
        onEdit={(id) => openSheet({ editar: String(id) })}
      />
    )
  }
  return null
}
