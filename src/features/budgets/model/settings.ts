import type { BudgetSettings } from '@/shared/api/types'

export const MAX_START_DAY = 28
export const MAX_FIXED_RAMP_DAYS = 15

export interface SettingsForm {
  startDay: string
  rampDays: string
}

export type SettingsErrors = Partial<Record<keyof SettingsForm, string>>

export function settingsForm(settings: BudgetSettings): SettingsForm {
  return { startDay: String(settings.start_day), rampDays: String(settings.fixed_ramp_days) }
}

const wholeIn = (text: string, max: number) => {
  const value = Number(text.trim())
  return /^\d+$/.test(text.trim()) && value >= 1 && value <= max ? value : null
}

export function validateSettings(form: SettingsForm): SettingsErrors {
  const errors: SettingsErrors = {}
  if (wholeIn(form.startDay, MAX_START_DAY) === null) errors.startDay = `Un día entre 1 y ${MAX_START_DAY}.`
  if (wholeIn(form.rampDays, MAX_FIXED_RAMP_DAYS) === null) errors.rampDays = `Entre 1 y ${MAX_FIXED_RAMP_DAYS} días.`
  return errors
}

export function toSettingsBody(form: SettingsForm): BudgetSettings {
  return { start_day: Number(form.startDay.trim()), fixed_ramp_days: Number(form.rampDays.trim()) }
}

/** "El periodo va del 1 al último día del mes" / "del 25 al 24 del mes siguiente". */
export function periodDescription(startDay: number): string {
  return startDay === 1
    ? 'Cada periodo es un mes calendario.'
    : `Cada periodo va del ${startDay} al ${startDay - 1} del mes siguiente.`
}
