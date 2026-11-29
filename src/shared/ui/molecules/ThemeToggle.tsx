import { useThemePreference } from '@/shared/hooks/useThemePreference'
import { setThemePreference, type ThemePreference } from '@/shared/lib/theme'
import { SegmentedControl } from './SegmentedControl'

const OPTIONS = [
  { value: 'system', label: 'Sistema' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Oscuro' },
] as const satisfies readonly { value: ThemePreference; label: string }[]

export function ThemeToggle({ compact }: { compact?: boolean }) {
  const preference = useThemePreference()
  return (
    <SegmentedControl
      label="Tema"
      options={OPTIONS}
      value={preference}
      onChange={setThemePreference}
      compact={compact}
    />
  )
}
