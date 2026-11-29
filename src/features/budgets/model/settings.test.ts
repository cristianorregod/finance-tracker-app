import { describe, expect, it } from 'vitest'
import { periodDescription, toSettingsBody, validateSettings } from './settings'

describe('budget settings', () => {
  it('validates the start day and the fixed ramp', () => {
    expect(validateSettings({ startDay: '25', rampDays: '10' })).toEqual({})
    expect(validateSettings({ startDay: '31', rampDays: '0' })).toEqual({
      startDay: 'Un día entre 1 y 28.',
      rampDays: 'Entre 1 y 15 días.',
    })
    expect(toSettingsBody({ startDay: ' 25 ', rampDays: '10' })).toEqual({ start_day: 25, fixed_ramp_days: 10 })
    expect(periodDescription(1)).toBe('Cada periodo es un mes calendario.')
    expect(periodDescription(25)).toBe('Cada periodo va del 25 al 24 del mes siguiente.')
  })
})
