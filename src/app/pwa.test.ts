import { describe, expect, it, vi } from 'vitest'
import { getToast, triggerToastAction } from '@/shared/ui/molecules/toast-store'

const update = vi.fn(() => Promise.resolve())
let options: { onNeedRefresh?: () => void } = {}

vi.mock('virtual:pwa-register', () => ({
  registerSW: (given: typeof options) => {
    options = given
    return update
  },
}))

describe('service worker registration', () => {
  it('offers to reload into a new version instead of reloading by itself', async () => {
    Object.defineProperty(navigator, 'serviceWorker', { value: {}, configurable: true })
    const { registerServiceWorker } = await import('./pwa')
    registerServiceWorker()
    expect(update).not.toHaveBeenCalled()

    options.onNeedRefresh?.()
    const toast = getToast()
    expect(toast?.message).toBe('Hay una versión nueva')
    expect(toast?.action?.label).toBe('Actualizar')

    triggerToastAction(toast!.id)
    expect(update).toHaveBeenCalledWith(true)
  })
})
