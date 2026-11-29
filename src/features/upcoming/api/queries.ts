import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { unwrap } from '@/shared/api/errors'
import { invalidateLedger, invalidatePlanning, queryKeys } from '@/shared/api/query-keys'
import type { ConfirmOccurrenceBody } from '@/shared/api/types'

/** Pending recurrences (overdue first, with a possible match) and estimated card payments. */
export const upcomingQuery = (days = 30) =>
  queryOptions({
    queryKey: [...queryKeys.reports, 'upcoming', days],
    queryFn: () => unwrap(api.GET('/v1/reports/upcoming', { params: { query: { days } } })),
  })

export function useUpcoming(days = 30) {
  return useQuery(upcomingQuery(days))
}

interface OccurrenceRef {
  recurrenceId: number
  dueOn: string
}

const path = ({ recurrenceId, dueOn }: OccurrenceRef) => ({ recurrence_id: recurrenceId, due_on: dueOn })

/** Refresh everything an occurrence can change: the ledger and every planning report. */
function useInvalidateAll() {
  const queryClient = useQueryClient()
  return () => Promise.all([invalidateLedger(queryClient), invalidatePlanning(queryClient)]).then(() => undefined)
}

/** Record the movement of an occurrence (with changes), or link an existing one ("Es este"). */
export function useConfirmOccurrence() {
  const invalidate = useInvalidateAll()
  return useMutation({
    mutationFn: ({ body, ...ref }: OccurrenceRef & { body: ConfirmOccurrenceBody }) =>
      unwrap(api.POST('/v1/recurrences/{recurrence_id}/occurrences/{due_on}/confirm', { params: { path: path(ref) }, body })),
    onSuccess: invalidate,
  })
}

export function useSkipOccurrence() {
  const invalidate = useInvalidateAll()
  return useMutation({
    mutationFn: (ref: OccurrenceRef) =>
      unwrap(api.POST('/v1/recurrences/{recurrence_id}/occurrences/{due_on}/skip', { params: { path: path(ref) } })),
    onSuccess: invalidate,
  })
}

/** Put a skipped or linked occurrence back to pending (a linked movement stays). */
export function useUndoOccurrence() {
  const invalidate = useInvalidateAll()
  return useMutation({
    mutationFn: (ref: OccurrenceRef) =>
      unwrap(api.DELETE('/v1/recurrences/{recurrence_id}/occurrences/{due_on}', { params: { path: path(ref) } })),
    onSuccess: invalidate,
  })
}

/** Undo a confirmation: delete the movement it created, which reopens the occurrence. */
export function useDeleteConfirmedMovement() {
  const invalidate = useInvalidateAll()
  return useMutation({
    mutationFn: (transactionId: number) =>
      unwrap(api.DELETE('/v1/transactions/{transaction_id}', { params: { path: { transaction_id: transactionId } } })),
    onSuccess: invalidate,
  })
}
