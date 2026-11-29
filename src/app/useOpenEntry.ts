import { useCallback } from 'react'
import { useSheetParams } from '@/shared/hooks/useSheetParams'

/** Openers for the capture sheet, shared by the shell and the account screens. */
export function useOpenEntry() {
  const { openSheet } = useSheetParams()
  const openNew = useCallback(() => openSheet({ nuevo: 'gasto' }), [openSheet])
  /** A transfer that pays the card; from a fund it prefills that fund's share of the statement. */
  const payCard = useCallback(
    (cardId: number, fromId?: number) =>
      openSheet({ nuevo: 'transferencia', pagar: String(cardId), ...(fromId ? { desde: String(fromId) } : {}) }),
    [openSheet],
  )
  return { openNew, payCard }
}
