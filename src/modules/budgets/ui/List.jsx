import { BudgetCard } from '@/shared/components/BudgetCard'
import { useDispatch, useSelector } from 'react-redux'
import { selectBudget, setViewState } from '../slice'
import { BUDGETS_VIEWS } from '@/shared/helpers/constants'

export const BudgetList = () => {
  const dispatch = useDispatch()
  const { budgets } = useSelector((state) => state.budgets)

  const handleEdit = (budget) => {
    dispatch(selectBudget(budget))
    dispatch(setViewState(BUDGETS_VIEWS.EDIT_BUDGET))
  }

  return (
    <section className="grid pb-20 lg:grid-cols-4 md:grid-cols-2 grid-cols-1 items-center md:gap-2.5 gap-4">
      {budgets.map((budget, key) => (
        <BudgetCard key={key} budget={budget} onEdit={() => handleEdit(budget)} />
      ))}
    </section>
  )
}
