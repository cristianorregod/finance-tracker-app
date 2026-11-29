import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { api } from '@/shared/api/client'
import { describeError, unwrap } from '@/shared/api/errors'
import { invalidateLedger } from '@/shared/api/query-keys'
import type { Transaction, UpdateTransactionBody } from '@/shared/api/types'
import { showToast } from '@/shared/ui/molecules/toast-store'
import type { Submission } from '../model/draft'

/** Create a movement, or a split purchase as one atomic batch sharing a group_id. */
export function useCreateEntry() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (submission: Submission): Promise<Transaction[]> => {
      if (submission.type === 'batch') {
        const batch = await unwrap(api.POST('/v1/transactions/batch', { body: { transactions: submission.bodies } }))
        return batch.transactions
      }
      return [await unwrap(api.POST('/v1/transactions', { body: submission.body }))]
    },
    onSuccess: () => invalidateLedger(queryClient),
  })
}

export function useUpdateEntry() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: UpdateTransactionBody }) =>
      unwrap(api.PATCH('/v1/transactions/{transaction_id}', { params: { path: { transaction_id: id } }, body })),
    onSuccess: () => invalidateLedger(queryClient),
  })
}

/** Undo actions for the toast shown after saving. */
export function useEntryUndo() {
  const queryClient = useQueryClient()

  const removeCreated = useCallback(
    async (created: Transaction[]) => {
      const [first] = created
      if (!first) return
      try {
        await unwrap(
          api.DELETE('/v1/transactions/{transaction_id}', {
            params: { path: { transaction_id: first.id }, query: { delete_group: Boolean(first.group_id) } },
          }),
        )
        await invalidateLedger(queryClient)
      } catch (error) {
        showToast({ message: `No se pudo deshacer: ${describeError(error)}` })
      }
    },
    [queryClient],
  )

  const restore = useCallback(
    async (id: number, body: UpdateTransactionBody) => {
      try {
        await unwrap(api.PATCH('/v1/transactions/{transaction_id}', { params: { path: { transaction_id: id } }, body }))
        await invalidateLedger(queryClient)
      } catch (error) {
        showToast({ message: `No se pudo deshacer: ${describeError(error)}` })
      }
    },
    [queryClient],
  )

  return { removeCreated, restore }
}
