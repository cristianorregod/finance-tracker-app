import { useForm } from 'react-hook-form'
import { ChevronLeftIcon } from '@heroicons/react/24/solid'
import { Button, Typography } from '@material-tailwind/react'
import { IconPicker } from '@/shared/components/IconPicker'
import { DefaultInput } from '@/shared/components/DefaultInput'
import { useDispatch, useSelector } from 'react-redux'
import useBudget from '../hooks'
import { setViewState } from '../slice'
import { BUDGETS_VIEWS } from '@/shared/helpers/constants'

export const EditBudget = () => {
  const dispatch = useDispatch()
  const { updateBudget } = useBudget()
  const { budgetSelected } = useSelector((state) => state.budgets)

  const { register, handleSubmit, setValue, formState: { errors } } = useForm({
    defaultValues: {
      name: budgetSelected?.name ?? '',
      description: budgetSelected?.description ?? '',
      amount: budgetSelected?.amount ?? '',
    },
  })

  const onSubmit = async (data) => {
    const payload = {
      name: data.name,
      description: data.description || null,
      amount: Number(data.amount),
      icon: data.icon ?? budgetSelected.icon,
    }
    await updateBudget(budgetSelected.id, payload)
    dispatch(setViewState(BUDGETS_VIEWS.BUDGET_LIST))
  }

  return (
    <div>
      <Button
        variant="outlined"
        size="sm"
        className="flex items-center gap-2 rounded-full"
        onClick={() => dispatch(setViewState(BUDGETS_VIEWS.BUDGET_LIST))}
      >
        <ChevronLeftIcon strokeWidth={4} className="size-4" /> Back
      </Button>
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="w-full max-w-md mt-10 mx-auto p-6 bg-white rounded-lg shadow-md"
        autoComplete="off"
      >
        <Typography variant="h4" color="blue-gray" className="mb-6">
          Edit Budget
        </Typography>
        <DefaultInput
          className="mb-4"
          label="Budget name"
          name="name"
          required={true}
          register={register}
          error={errors.name}
        />
        <DefaultInput
          className="mb-4"
          label="Description"
          name="description"
          required={false}
          register={register}
          error={errors.description}
        />
        <div className="grid lg:grid-cols-2 lg:gap-4">
          <DefaultInput
            className="mb-4"
            label="Budget amount"
            name="amount"
            required={true}
            register={register}
            error={errors.amount}
          />
          <IconPicker onIconSelect={setValue} defaultIcon={budgetSelected?.icon} />
        </div>
        <Button variant="gradient" className="w-full mt-4 rounded-full" type="submit">
          Save Changes
        </Button>
      </form>
    </div>
  )
}
