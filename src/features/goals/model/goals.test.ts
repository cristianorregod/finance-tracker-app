import { describe, expect, it } from 'vitest'
import { db } from '@/test/db'
import { makeTransaction } from '@/test/fixtures'
import { computeGoal, goalList } from '@/test/goals'
import { SAVINGS_ID, seedGoalRecipe } from '@/test/recipes'
import { goalsTitle, goalView } from './goals'

describe('goals (recetario 4.4)', () => {
  it('reads progress and the suggested contribution', () => {
    seedGoalRecipe()
    const goal = computeGoal(db.goals[0]!)
    expect(goalView(goal)).toEqual({
      percent: 35,
      saved: '$ 3.500.000',
      target: '$ 10.000.000',
      // 6.500.000 ÷ 13 months
      suggested: '$ 500.000 al mes',
      contributed: '$ 0 de $ 500.000',
      status: null,
      note: 'Hasta dic 2027 · saldo de Ahorro hijo',
    })
    expect(goalsTitle(goalList(false))).toBe('$ 3.500.000 ahorrados en metas')
  })

  it('counts a transfer as this period’s contribution', () => {
    seedGoalRecipe()
    db.today = '2026-12-01'
    Object.assign(db.accounts.find((account) => account.id === SAVINGS_ID)!, { balance: '4000000' })
    db.transactions.push(
      makeTransaction({
        id: 600,
        kind: 'transfer',
        date: '2026-12-01',
        description: 'Ahorro',
        entries: [
          { account_id: 1, currency: 'COP', amount: '-500000', amount_base: '-500000' },
          { account_id: SAVINGS_ID, currency: 'COP', amount: '500000', amount_base: '500000' },
        ],
      }),
    )
    const view = goalView(computeGoal(db.goals[0]!))
    expect(view).toMatchObject({ percent: 40, suggested: '$ 500.000 al mes', contributed: '$ 500.000 de $ 500.000' })
  })

  it('labels reached and overdue goals', () => {
    seedGoalRecipe()
    const reached = computeGoal({ ...db.goals[0]!, target_amount: '3000000' })
    expect(goalView(reached)).toMatchObject({ percent: 100, status: 'Cumplida', suggested: 'Meta cumplida' })
    const overdue = computeGoal({ ...db.goals[0]!, target_date: '2026-10-31' })
    expect(goalView(overdue).status).toBe('Vencida')
    const undated = computeGoal({ ...db.goals[0]!, target_date: null })
    expect(goalView(undated)).toMatchObject({ suggested: 'Sin fecha, sin aporte sugerido', note: 'Sin fecha · saldo de Ahorro hijo' })
  })
})
