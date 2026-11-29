import { registerSW } from 'virtual:pwa-register'
import { showToast } from '@/shared/ui/molecules/toast-store'

const ONE_HOUR = 60 * 60 * 1000

/**
 * Register the service worker (app-shell precache only; API calls always go to the network).
 * When a new version is ready the app offers to reload instead of doing it mid-entry.
 */
export function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator)) return
  const updateServiceWorker = registerSW({
    onNeedRefresh() {
      showToast({
        message: 'Hay una versión nueva',
        action: { label: 'Actualizar', onAction: () => void updateServiceWorker(true) },
        duration: ONE_HOUR,
      })
    },
  })
}
