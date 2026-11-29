import { useEffect } from 'react'
import { flushPendingDeletes } from '@/features/transactions/api/queries'
import { TransactionDetailSheet } from '@/features/transactions/ui/TransactionDetailSheet'
import { useSheetParams } from '@/shared/hooks/useSheetParams'

const positiveId = (value: string | null): number | null => {
  const id = Number(value)
  return value && Number.isInteger(id) && id > 0 ? id : null
}

/** Sheets opened through the URL (?tx=…), available on every signed-in route. */
export function AppSheets() {
  const { params, closeSheet } = useSheetParams()
  const detailId = positiveId(params.get('tx'))

  // A pending delete must not be lost when the tab closes: commit it right away.
  useEffect(() => {
    window.addEventListener('pagehide', flushPendingDeletes)
    return () => window.removeEventListener('pagehide', flushPendingDeletes)
  }, [])

  return detailId ? <TransactionDetailSheet key={detailId} id={detailId} onClose={closeSheet} /> : null
}
