import { useSyncExternalStore } from 'react'
import styles from './Toast.module.css'
import { getToast, subscribeToast, triggerToastAction } from './toast-store'

/** Renders the current toast. Mount once, near the root. */
export function ToastHost() {
  const toast = useSyncExternalStore(subscribeToast, getToast, getToast)
  return (
    <div role="status" aria-live="polite">
      {toast ? (
        <div className={styles.toast}>
          <span>{toast.message}</span>
          {toast.action ? (
            <button type="button" onClick={() => triggerToastAction(toast.id)}>
              {toast.action.label}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
