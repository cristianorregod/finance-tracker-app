import { describeError } from '@/shared/api/errors'
import type { ConfirmOccurrenceBody } from '@/shared/api/types'
import { showToast } from '@/shared/ui/molecules/toast-store'
import { confirmedMessage, occurrenceKey, type RecurrenceItem } from '../model/upcoming'
import { useConfirmOccurrence, useDeleteConfirmedMovement, useSkipOccurrence, useUndoOccurrence } from './queries'

const ref = (item: RecurrenceItem) => ({ recurrenceId: item.recurrence_id, dueOn: item.due_on })

/**
 * The one-tap actions of Próximos pagos, each with an undo toast: confirming deletes the
 * movement it created on undo (which reopens the occurrence); "Es este" and "Omitir" put the
 * occurrence back to pending (a linked movement stays).
 */
export function useUpcomingActions() {
  const confirm = useConfirmOccurrence()
  const skip = useSkipOccurrence()
  const undo = useUndoOccurrence()
  const deleteMovement = useDeleteConfirmedMovement()
  const undoFailed = (error: unknown) => showToast({ message: `No se pudo deshacer: ${describeError(error)}` })
  const reopen = (item: RecurrenceItem) => () => undo.mutate(ref(item), { onError: undoFailed })

  const confirmItem = async (item: RecurrenceItem, body: ConfirmOccurrenceBody = {}) => {
    const result = await confirm.mutateAsync({ ...ref(item), body })
    showToast({
      message: confirmedMessage(item),
      action: {
        label: 'Deshacer',
        onAction: () => {
          if (result.transaction_id !== null) deleteMovement.mutate(result.transaction_id, { onError: undoFailed })
        },
      },
    })
  }

  const linkMatch = async (item: RecurrenceItem) => {
    if (!item.match) return
    await confirm.mutateAsync({ ...ref(item), body: { transaction_id: item.match.transaction_id } })
    showToast({
      message: `${item.name}: vinculado con el movimiento que ya estaba registrado`,
      action: { label: 'Deshacer', onAction: reopen(item) },
    })
  }

  const skipItem = async (item: RecurrenceItem) => {
    await skip.mutateAsync(ref(item))
    showToast({ message: `${item.name} omitido`, action: { label: 'Deshacer', onAction: reopen(item) } })
  }

  /** For one-tap buttons: the error goes to a toast. */
  const tap = (action: (item: RecurrenceItem) => Promise<void>) => (item: RecurrenceItem) => {
    action(item).catch((error: unknown) => showToast({ message: describeError(error) }))
  }

  const variables = confirm.isPending ? confirm.variables : skip.isPending ? skip.variables : undefined
  const busyKey = variables ? `${variables.recurrenceId}:${variables.dueOn}` : null

  return {
    confirmItem,
    linkMatch,
    skipItem,
    tapConfirm: tap((item) => confirmItem(item)),
    tapLink: tap(linkMatch),
    tapSkip: tap(skipItem),
    isBusy: (item: RecurrenceItem) => busyKey === occurrenceKey(item),
  }
}
