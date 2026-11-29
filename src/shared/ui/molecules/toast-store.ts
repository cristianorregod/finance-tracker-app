/**
 * One toast at a time, as in the prototype. A toast may offer an action (usually "Deshacer").
 * `onExpire` runs when the toast goes away without its action being used: on timeout, when
 * dismissed, or when a newer toast replaces it. That makes it the place to commit a delayed
 * operation such as a delete.
 */
export interface ToastAction {
  label: string
  onAction: () => void
}

export interface ToastOptions {
  message: string
  action?: ToastAction
  onExpire?: () => void
  duration?: number
}

export interface Toast extends ToastOptions {
  id: number
}

export const TOAST_DURATION = 5000

let current: Toast | null = null
let timer: ReturnType<typeof setTimeout> | undefined
let sequence = 0
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((listener) => listener())
}

function finish(runExpire: boolean) {
  const toast = current
  clearTimeout(timer)
  current = null
  if (runExpire) toast?.onExpire?.()
}

export function showToast(options: ToastOptions): number {
  finish(true)
  sequence += 1
  const toast: Toast = { ...options, id: sequence }
  current = toast
  timer = setTimeout(() => {
    if (current?.id !== toast.id) return
    finish(true)
    emit()
  }, options.duration ?? TOAST_DURATION)
  emit()
  return toast.id
}

/** Use the toast's action (e.g. undo): its onExpire never runs. */
export function triggerToastAction(id: number): void {
  if (current?.id !== id) return
  const action = current.action
  finish(false)
  emit()
  action?.onAction()
}

export function dismissToast(id?: number): void {
  if (!current || (id !== undefined && current.id !== id)) return
  finish(true)
  emit()
}

export function getToast(): Toast | null {
  return current
}

export function subscribeToast(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Test helper. */
export function resetToasts(): void {
  clearTimeout(timer)
  current = null
}
