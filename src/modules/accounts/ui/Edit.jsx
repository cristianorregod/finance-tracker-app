import { useForm } from 'react-hook-form'
import { ChevronLeftIcon } from '@heroicons/react/24/solid'
import { Button, Typography } from '@material-tailwind/react'
import { IconPicker } from '@/shared/components/IconPicker'
import { DefaultInput } from '@/shared/components/DefaultInput'
import { SelectField } from '@/shared/components/SelectField'
import { useDispatch, useSelector } from 'react-redux'
import useAccount from '../hooks'
import { setViewState } from '../slice'
import { ACCOUNT_TYPES, ACCOUNTS_VIEWS } from '@/shared/helpers/constants'

export const EditAccount = () => {
  const dispatch = useDispatch()
  const { updateAccount } = useAccount()
  const { accountSelected, accountDetails } = useSelector((state) => state.accounts)
  const hasTransactions = (accountDetails?.transactions?.length ?? 0) > 0

  const { register, handleSubmit, setValue, control, formState: { errors } } = useForm({
    defaultValues: {
      name: accountSelected?.name ?? '',
      account_type: String(accountSelected?.account_type ?? ''),
      initial_balance: accountSelected?.initial_balance ?? '',
    },
  })

  const onSubmit = async (data) => {
    const payload = {
      name: data.name,
      account_type: data.account_type,
      icon: data.icon ?? accountSelected.icon,
    }
    if (!hasTransactions) {
      payload.initial_balance = Number(data.initial_balance)
    }
    await updateAccount(accountSelected.id, payload)
    dispatch(setViewState(ACCOUNTS_VIEWS.ACCOUNT_SELECTED))
  }

  return (
    <div>
      <Button
        variant="outlined"
        size="sm"
        className="flex items-center gap-2 rounded-full"
        onClick={() => dispatch(setViewState(ACCOUNTS_VIEWS.ACCOUNT_SELECTED))}
      >
        <ChevronLeftIcon strokeWidth={4} className="size-4" /> Back
      </Button>
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="w-full max-w-md mt-10 mx-auto p-6 bg-white rounded-lg shadow-md"
        autoComplete="off"
      >
        <Typography variant="h4" color="blue-gray" className="mb-6">
          Edit Account
        </Typography>
        <DefaultInput
          className="mb-4"
          label="Account name"
          name="name"
          required={true}
          register={register}
          error={errors.name}
        />
        <SelectField
          control={control}
          className="mb-4"
          label="Account type"
          name="account_type"
          register={register}
          error={errors.account_type}
          options={ACCOUNT_TYPES}
        />
        <div className="grid lg:grid-cols-2 lg:gap-4">
          {!hasTransactions && (
            <DefaultInput
              className="mb-4"
              label="Initial balance"
              name="initial_balance"
              required={true}
              register={register}
              error={errors.initial_balance}
            />
          )}
          <IconPicker onIconSelect={setValue} defaultIcon={accountSelected?.icon} />
        </div>
        <Button variant="gradient" className="w-full mt-4 rounded-full" type="submit">
          Save Changes
        </Button>
      </form>
    </div>
  )
}
