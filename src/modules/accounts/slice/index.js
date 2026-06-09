import { createSlice } from '@reduxjs/toolkit'

const accountsSlice = createSlice({
  name: 'accounts',
  initialState: {
    accounts: [],
    accountSelected: null,
    viewState: 'account-list', // account-list, account-selected, new-account
    newAccount: null,
    accountDetails: null,
  },
  reducers: {
    setAccounts: (state, action) => {
      state.accounts = action.payload
    },
    selectAccount: (state, action) => {
      state.accountSelected = action.payload.account
      state.viewState = action.payload.view
    },
    setViewState: (state, action) => {
      state.viewState = action.payload
    },
    addAccount: (state, action) => {
      state.accounts.push(action.payload)
    },
    setAccountDetails: (state, action) => {
      state.accountDetails = action.payload
    },
    updateAccount: (state, action) => {
      const idx = state.accounts.findIndex((a) => a.id === action.payload.id)
      if (idx !== -1) state.accounts[idx] = action.payload
      if (state.accountDetails?.id === action.payload.id) {
        state.accountDetails = { ...state.accountDetails, ...action.payload }
      }
      if (state.accountSelected?.id === action.payload.id) {
        state.accountSelected = action.payload
      }
    },
  },
})

export const { setAccounts, selectAccount, setViewState, addAccount, setAccountDetails, updateAccount } = accountsSlice.actions
export default accountsSlice.reducer
