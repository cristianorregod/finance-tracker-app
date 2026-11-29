import { useSyncExternalStore } from 'react'
import { getThemePreference, subscribeTheme, type ThemePreference } from '@/shared/lib/theme'

export function useThemePreference(): ThemePreference {
  return useSyncExternalStore(subscribeTheme, getThemePreference, getThemePreference)
}
