import { describe, expect, it } from 'vitest'
import {
  addDays,
  addMonths,
  dayOfWeek,
  daysInMonth,
  endOfMonth,
  formatDay,
  formatDayMonth,
  formatDayWithYear,
  formatMonthName,
  formatMonthShort,
  formatMonthYear,
  isISODate,
  parseISODate,
  startOfMonth,
  todayISO,
} from './dates'

describe('todayISO', () => {
  it('uses the Bogota calendar day, not the UTC one', () => {
    // 03:00 UTC on the 29th is still 22:00 on the 28th in Bogota (UTC-5).
    expect(todayISO('America/Bogota', new Date('2026-11-29T03:00:00Z'))).toBe('2026-11-28')
    expect(todayISO('America/Bogota', new Date('2026-11-29T05:00:00Z'))).toBe('2026-11-29')
  })

  it('handles the turn of the year', () => {
    expect(todayISO('America/Bogota', new Date('2027-01-01T04:59:59Z'))).toBe('2026-12-31')
  })
})

describe('parsing', () => {
  it('validates real calendar dates', () => {
    expect(isISODate('2026-02-28')).toBe(true)
    expect(isISODate('2028-02-29')).toBe(true)
    expect(isISODate('2026-02-29')).toBe(false)
    expect(isISODate('2026-13-01')).toBe(false)
    expect(isISODate('28/11/2026')).toBe(false)
  })

  it('splits a date into parts', () => {
    expect(parseISODate('2026-11-05')).toEqual({ year: 2026, month: 11, day: 5 })
    expect(() => parseISODate('nope')).toThrow()
  })
})

describe('arithmetic', () => {
  it('adds days across months and years', () => {
    expect(addDays('2026-11-28', 3)).toBe('2026-12-01')
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31')
  })

  it('adds months clamping to the month length', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28')
    expect(addMonths('2026-11-28', -5)).toBe('2026-06-28')
    expect(addMonths('2026-12-15', 1)).toBe('2027-01-15')
    expect(addMonths('2026-01-15', -1)).toBe('2025-12-15')
  })

  it('finds month boundaries', () => {
    expect(startOfMonth('2026-11-28')).toBe('2026-11-01')
    expect(endOfMonth('2026-11-28')).toBe('2026-11-30')
    expect(endOfMonth('2028-02-03')).toBe('2028-02-29')
    expect(daysInMonth(2026, 2)).toBe(28)
  })

  it('knows the weekday', () => {
    expect(dayOfWeek('2026-11-28')).toBe(6)
    expect(dayOfWeek('2026-11-29')).toBe(0)
  })
})

describe('formatting', () => {
  it('formats days in Spanish', () => {
    expect(formatDay('2026-11-28')).toBe('sáb 28 nov')
    expect(formatDay('2026-11-04')).toBe('mié 4 nov')
    expect(formatDayWithYear('2026-11-28')).toBe('sáb 28 nov 2026')
    expect(formatDayMonth('2026-12-05')).toBe('5 dic')
  })

  it('formats months', () => {
    expect(formatMonthShort('2026-11')).toBe('nov')
    expect(formatMonthShort('2026-01-15')).toBe('ene')
    expect(formatMonthName('2026-11-28')).toBe('Noviembre')
    expect(formatMonthYear('2026-06')).toBe('jun 2026')
  })
})
