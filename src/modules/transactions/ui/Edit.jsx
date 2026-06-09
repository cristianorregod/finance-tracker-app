import { Button } from '@material-tailwind/react'
import { useDispatch, useSelector } from 'react-redux'
import { setTransactionView } from '../slice'
import { TRANSACTION_TYPES, TRANSACTION_TYPES_OPTIONS, TRANSACTIONS_VIEWS } from '@/shared/helpers/constants'
import { ChevronLeftIcon } from '@heroicons/react/24/solid'
import { CurrencyField } from '@/shared/components/CurrencyField'
import { useForm } from 'react-hook-form'
import { Typography } from '@material-tailwind/react'
import { DefaultInput } from '@/shared/components/DefaultInput'
import { SelectField } from '@/shared/components/SelectField'
import { IconPicker } from '@/shared/components/IconPicker'
import useTransaction from '../hooks'

export const EditTransaction = () => {
  const dispatch = useDispatch()
  const { updateTransaction } = useTransaction()
  const { transactionSelected } = useSelector((state) => state.transactions)
  const { categories } = useSelector((state) => state.dashboard)
  const { accounts } = useSelector((state) => state.accounts)
  const { budgets } = useSelector((state) => state.budgets)

  const { register, handleSubmit, control, setValue, watch, formState: { errors } } = useForm({
    defaultValues: {
      title: transactionSelected?.title ?? '',
      description: transactionSelected?.description ?? '',
      amount: transactionSelected?.amount ?? 0,
      type: transactionSelected?.type ?? '',
      from_account_id: transactionSelected?.from_account ? String(transactionSelected.from_account.id) : '',
      to_account_id: transactionSelected?.to_account ? String(transactionSelected.to_account.id) : '',
      budget_id: transactionSelected?.budget ? String(transactionSelected.budget.id) : '',
      category_id: transactionSelected?.category ? String(transactionSelected.category.id) : '',
      transaction_date: transactionSelected?.transaction_date ?? '',
    },
  })

  const transaction_type = watch('type')

  const onSubmit = async (data) => {
    const payload = {
      title: data.title,
      description: data.description || null,
      amount: data.amount,
      type: data.type,
      icon: data.icon ?? transactionSelected.icon,
      transaction_date: data.transaction_date,
      category_id: data.category_id ? Number(data.category_id) : null,
      budget_id: data.budget_id ? Number(data.budget_id) : null,
      to_account_id: data.to_account_id ? Number(data.to_account_id) : null,
      from_account_id: data.from_account_id ? Number(data.from_account_id) : null,
    }
    await updateTransaction(transactionSelected.id, payload)
    dispatch(setTransactionView(TRANSACTIONS_VIEWS.TRANSACTION_LIST))
  }

  return (
    <div className="pb-20">
      <Button
        variant="outlined"
        size="sm"
        className="flex items-center gap-2 rounded-full"
        onClick={() => dispatch(setTransactionView(TRANSACTIONS_VIEWS.TRANSACTION_LIST))}
      >
        <ChevronLeftIcon strokeWidth={4} className="size-4" /> Back
      </Button>
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="w-full lg:max-w-fit mt-10 mx-auto p-6 bg-white rounded-lg shadow-md"
        autoComplete="off"
      >
        <Typography variant="h4" color="blue-gray" className="mb-6">
          Edit Transaction
        </Typography>
        <DefaultInput
          className="mb-4"
          label="Title"
          name="title"
          required={true}
          register={register}
          validation={{
            minLength: { value: 15, message: 'At least 15 characters' },
            maxLength: { value: 25, message: 'Maximum 25 characters' },
          }}
          error={errors.title}
        />
        <DefaultInput
          className="mb-4"
          label="Description"
          name="description"
          required={false}
          register={register}
          error={errors.description}
        />
        <div className="grid lg:grid-cols-2 gap-x-4">
          <CurrencyField className="mb-4" control={control} label="Amount" name="amount" required={true} />
          <SelectField
            control={control}
            className="mb-4"
            label="Type"
            name="type"
            options={TRANSACTION_TYPES_OPTIONS}
          />
          <SelectField
            control={control}
            className="mb-4"
            label="Destination account"
            name="to_account_id"
            options={accounts}
          />
          {transaction_type !== TRANSACTION_TYPES.INCOME && (
            <SelectField
              control={control}
              className="mb-4"
              label="Origin account"
              name="from_account_id"
              options={accounts}
            />
          )}
          {transaction_type !== TRANSACTION_TYPES.INCOME && (
            <SelectField
              control={control}
              className="mb-4"
              label="Budget"
              name="budget_id"
              options={budgets}
            />
          )}
          <SelectField
            control={control}
            className="mb-4"
            label="Category"
            name="category_id"
            options={categories}
          />
          <DefaultInput
            control={control}
            className="mb-4"
            type="date"
            label="Transaction date"
            name="transaction_date"
            required={true}
            register={register}
            error={errors.transaction_date}
          />
          <IconPicker onIconSelect={setValue} defaultIcon={transactionSelected?.icon} />
        </div>
        <Button variant="gradient" className="w-full mt-4 rounded-full" type="submit">
          Save Changes
        </Button>
      </form>
    </div>
  )
}
