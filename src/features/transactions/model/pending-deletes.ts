/**
 * Movements deleted in the UI but not yet in the API. A delete waits for its undo toast to
 * expire; meanwhile the movements are hidden everywhere, and undo simply shows them again.
 */
let hidden: ReadonlySet<number> = new Set()
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((listener) => listener())
}

export function hideTransactions(ids: number[]): void {
  hidden = new Set([...hidden, ...ids])
  emit()
}

export function showTransactions(ids: number[]): void {
  const next = new Set(hidden)
  ids.forEach((id) => next.delete(id))
  hidden = next
  emit()
}

export function getHiddenTransactions(): ReadonlySet<number> {
  return hidden
}

export function subscribeHiddenTransactions(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Test helper. */
export function resetHiddenTransactions(): void {
  hidden = new Set()
}
