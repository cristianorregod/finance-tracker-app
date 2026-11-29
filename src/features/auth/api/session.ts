import { useSyncExternalStore } from 'react'
import { getSessionStatus, subscribeSession, type SessionStatus } from '@/shared/api/session'

export function useSessionStatus(): SessionStatus {
  return useSyncExternalStore(subscribeSession, getSessionStatus, getSessionStatus)
}
