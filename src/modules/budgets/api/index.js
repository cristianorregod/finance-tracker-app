import { apiFetch } from '@/shared/api/apiFetch'

const BudgetApi = {
  create: async (budget) => {
    return await apiFetch('/budgets/', {
      method: 'POST',
      body: JSON.stringify(budget),
    })
  },
  update: async (id, payload) => {
    return await apiFetch(`/budgets/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    })
  },
}

export default BudgetApi
