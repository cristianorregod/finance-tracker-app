import { describe, expect, it } from 'vitest'
import { makeCategoryTree } from '@/test/fixtures'
import { draftFromLines, exclusivityConflict, lineChoices, newRow, toLinesBody, validateDraft } from './draft'

const tree = makeCategoryTree()
const line = (category_id: number, amount: string, behavior: 'fixed' | 'variable' = 'variable') => ({
  category_id,
  amount,
  behavior,
  rollover: false,
})

describe('editing amounts', () => {
  it('prefills the inputs and saves only lines with an amount', () => {
    const draft = draftFromLines([line(21, '2000000', 'fixed'), line(31, '1000000')])
    expect(draft).toEqual([
      { categoryId: 21, amount: '2.000.000', behavior: 'fixed', rollover: false },
      { categoryId: 31, amount: '1.000.000', behavior: 'variable', rollover: false },
    ])
    const edited = [{ ...draft[0]!, amount: '' }, { ...draft[1]!, amount: '1,2m', rollover: true }, { ...newRow(42), amount: '80k' }]
    expect(toLinesBody(edited)).toEqual([
      { category_id: 31, amount: '1200000', behavior: 'variable', rollover: true },
      { category_id: 42, amount: '80000', behavior: 'variable', rollover: false },
    ])
  })

  it('flags amounts that are not numbers', () => {
    const errors = validateDraft([{ ...newRow(31), amount: 'mucho' }], tree)
    expect(errors).toEqual({ rows: { 31: 'Escribe un monto válido.' }, form: null })
  })

  it('never keeps a group line next to lines of its categories', () => {
    const both = [{ ...newRow(30), amount: '1.500.000' }, { ...newRow(31), amount: '1.000.000' }]
    expect(exclusivityConflict(both, tree)).toBe(
      'Alimentación: usa una línea para todo el grupo o líneas por categoría, no ambas.',
    )
    // Clearing one of them removes it, and the rule holds again.
    expect(exclusivityConflict([both[0]!, { ...both[1]!, amount: '0' }], tree)).toBeNull()
  })

  it('disables the choices that would break the group rule', () => {
    const choices = lineChoices(tree, [newRow(31), newRow(20)])
    const food = choices.find((group) => group.name === 'Alimentación')!
    expect(food.options.map((option) => [option.label, option.disabledReason])).toEqual([
      ['Todo el grupo Alimentación', 'Ya tiene líneas por categoría'],
      ['Mercado', 'Ya tiene línea'],
      ['Restaurantes', null],
      ['Domicilios', null],
    ])
    const housing = choices.find((group) => group.name === 'Vivienda')!
    expect(housing.options.map((option) => option.disabledReason)).toEqual([
      'Ya tiene línea',
      'Su grupo ya tiene una línea',
      'Su grupo ya tiene una línea',
    ])
    // Groups without categories are budgeted directly, and income never shows.
    expect(choices.find((group) => group.name === 'Regalos y donaciones')!.options[0]!.label).toBe('Regalos y donaciones')
    expect(choices.some((group) => group.name === 'Ingresos')).toBe(false)
  })
})
