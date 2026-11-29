import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dismissToast, getToast, resetToasts, showToast, TOAST_DURATION, triggerToastAction } from './toast-store'

describe('toast store', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    resetToasts()
    vi.useRealTimers()
  })

  it('expires after the default duration and runs onExpire', () => {
    const onExpire = vi.fn()
    showToast({ message: 'Movimiento eliminado', onExpire })
    vi.advanceTimersByTime(TOAST_DURATION - 1)
    expect(getToast()?.message).toBe('Movimiento eliminado')
    expect(onExpire).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(getToast()).toBeNull()
    expect(onExpire).toHaveBeenCalledOnce()
  })

  it('runs the action instead of onExpire', () => {
    const onExpire = vi.fn()
    const onAction = vi.fn()
    const id = showToast({ message: 'Guardado', action: { label: 'Deshacer', onAction }, onExpire })
    triggerToastAction(id)
    vi.advanceTimersByTime(TOAST_DURATION * 2)
    expect(onAction).toHaveBeenCalledOnce()
    expect(onExpire).not.toHaveBeenCalled()
    expect(getToast()).toBeNull()
  })

  it('commits the previous toast when a new one replaces it', () => {
    const first = vi.fn()
    const second = vi.fn()
    showToast({ message: 'Uno', onExpire: first })
    showToast({ message: 'Dos', onExpire: second })
    expect(first).toHaveBeenCalledOnce()
    expect(second).not.toHaveBeenCalled()
    expect(getToast()?.message).toBe('Dos')
  })

  it('ignores actions of a toast that is gone', () => {
    const onAction = vi.fn()
    const id = showToast({ message: 'Uno', action: { label: 'Deshacer', onAction } })
    dismissToast()
    triggerToastAction(id)
    expect(onAction).not.toHaveBeenCalled()
  })
})
