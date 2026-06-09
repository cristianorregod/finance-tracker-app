import { logout, setError, setLoading } from '@/modules/dashboard/slice'
import { useDispatch } from 'react-redux'
import { toast } from 'sonner'
import { addAccount, setAccounts, setAccountDetails, updateAccount as updateAccountState } from '../slice'
import AccountApi from '../api'

const useAccount = () => {
  const dispatch = useDispatch()

  const getAccounts = async () => {
    dispatch(setLoading(true))
    try {
      const accounts = await AccountApi.get()
      dispatch(setAccounts(accounts))
      dispatch(setLoading(false))
    } catch (error) {
      console.log('error', error)
      toast.error('Failed to get accounts')
      dispatch(setError(error.message))
    } finally {
      dispatch(setLoading(false))
    }
  }

  const createAccount = async (account) => {
    dispatch(setLoading(true))
    try {
      const accountCreated = await AccountApi.create(account)
      dispatch(addAccount(accountCreated.account))
      toast.error(accountCreated.message)

      dispatch(setLoading(false))
    } catch (error) {
      console.log('error', error)
      toast.error('Failed to create account')
      dispatch(setError(error.message))
      dispatch(setLoading(false))
    }
  }

  const getAccountById = async (id) => {
    dispatch(setLoading(true))
    try {
      const account = await AccountApi.getById(id)
      dispatch(setAccountDetails(account))
      dispatch(setLoading(false))
    } catch (error) {
      console.log('error', error)
      toast.error('Failed to get account')
      dispatch(setError(error.message))
      dispatch(setLoading(false))
    }
  }
  const updateAccount = async (id, payload) => {
    dispatch(setLoading(true))
    try {
      const response = await AccountApi.update(id, payload)
      dispatch(updateAccountState(response.account))
      toast.success(response.message)
    } catch (error) {
      toast.error(error.data?.detail || 'Failed to update account')
      dispatch(setError(error.data?.detail || 'Failed to update account'))
    } finally {
      dispatch(setLoading(false))
    }
  }

  return { getAccounts, createAccount, getAccountById, updateAccount }
}

export default useAccount
