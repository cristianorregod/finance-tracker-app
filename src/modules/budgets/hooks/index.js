import { setError, setLoading } from '@/modules/dashboard/slice'
import { useDispatch } from 'react-redux'
import { toast } from 'sonner'
import BudgetApi from '../api'
import { addBudget, updateBudget as updateBudgetState } from '../slice'

const useBudget = () => {
  const dispatch = useDispatch()

  const createBudget = async (budget) => {
    dispatch(setLoading(true))
    try {
      const budgetCreated = await BudgetApi.create(budget)
      dispatch(addBudget(budgetCreated.budget))
      toast.success(budgetCreated.message)
    } catch (error) {
      toast.error('Failed to create budget')
      dispatch(setError(error.data?.detail || 'Failed to create budget'))
    } finally {
      dispatch(setLoading(false))
    }
  }

  const updateBudget = async (id, payload) => {
    dispatch(setLoading(true))
    try {
      const response = await BudgetApi.update(id, payload)
      dispatch(updateBudgetState(response.budget))
      toast.success(response.message)
    } catch (error) {
      toast.error(error.data?.detail || 'Failed to update budget')
      dispatch(setError(error.data?.detail || 'Failed to update budget'))
    } finally {
      dispatch(setLoading(false))
    }
  }

  return { createBudget, updateBudget }
}

export default useBudget
