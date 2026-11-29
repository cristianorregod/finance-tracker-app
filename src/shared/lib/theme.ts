import { readStorage, writeStorage } from './storage'

/** "system" follows prefers-color-scheme; the others pin <html data-theme>. */
export type ThemePreference = 'system' | 'light' | 'dark'

export const THEME_KEY = 'ft.theme'
const listeners = new Set<() => void>()

export function getThemePreference(): ThemePreference {
  const stored = readStorage(THEME_KEY)
  return stored === 'light' || stored === 'dark' ? stored : 'system'
}

export function applyTheme(preference: ThemePreference): void {
  const root = document.documentElement
  if (preference === 'system') delete root.dataset.theme
  else root.dataset.theme = preference
}

export function setThemePreference(preference: ThemePreference): void {
  writeStorage(THEME_KEY, preference === 'system' ? null : preference)
  applyTheme(preference)
  listeners.forEach((listener) => listener())
}

export function subscribeTheme(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
