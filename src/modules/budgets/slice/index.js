import { createSlice } from '@reduxjs/toolkit'

const budgetsSlice = createSlice({
  name: 'budgets',
  initialState: {
    budgets: [],
    budgetSelected: null,
    viewState: 'budget-list', // budget-list, budget-selected, new-budget
    newAccount: null,
  },
  reducers: {
    setBudgets: (state, action) => {
      state.budgets = action.payload
    },
    selectBudget: (state, action) => {
      state.budgetSelected = action.payload
    },
    setViewState: (state, action) => {
      state.viewState = action.payload
    },
    addBudget: (state, action) => {
      state.budgets.push(action.payload)
    },
    updateBudget: (state, action) => {
      const idx = state.budgets.findIndex((b) => b.id === action.payload.id)
      if (idx !== -1) state.budgets[idx] = action.payload
      if (state.budgetSelected?.id === action.payload.id) {
        state.budgetSelected = action.payload
      }
    },
  },
})

export const { setBudgets, selectBudget, setViewState, addBudget, updateBudget } = budgetsSlice.actions
export default budgetsSlice.reducer
