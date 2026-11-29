import { useCallback } from 'react'
import { useSheetParams } from '@/shared/hooks/useSheetParams'

/** Openers for the capture sheet, shared by the shell and the account screens. */
export function useOpenEntry() {
  const { openSheet } = useSheetParams()
  const openNew = useCallback(() => openSheet({ nuevo: 'gasto' }), [openSheet])
  const payCard = useCallback((cardId: number) => openSheet({ nuevo: 'transferencia', pagar: String(cardId) }), [openSheet])
  return { openNew, payCard }
}
