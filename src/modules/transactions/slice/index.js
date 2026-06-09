import { createSlice } from '@reduxjs/toolkit'

const transactionsSlice = createSlice({
  name: 'transactions',
  initialState: {
    transactions: [],
    transactionSelected: null,
    viewState: 'transaction-list',
  },
  reducers: {
    setTransactions: (state, action) => {
      state.transactions = action.payload
    },
    setTransactionView: (state, action) => {
      state.viewState = action.payload
    },
    setTransactionSelected: (state, action) => {
      state.transactionSelected = action.payload
    },
    addTransaction: (state, action) => {
      state.transactions.unshift(action.payload)
    },
    updateTransaction: (state, action) => {
      const idx = state.transactions.findIndex((t) => t.id === action.payload.id)
      if (idx !== -1) state.transactions[idx] = action.payload
    },
  },
})

export const { setTransactions, setTransactionView, setTransactionSelected, addTransaction, updateTransaction } = transactionsSlice.actions
export default transactionsSlice.reducer
