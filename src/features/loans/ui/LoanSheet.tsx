import { type FormEvent, useState } from 'react'
import { describeError } from '@/shared/api/errors'
import type { Account, Loan } from '@/shared/api/types'
import { Button } from '@/shared/ui/atoms/Button'
import { Input, Select } from '@/shared/ui/atoms/Input'
import { Field } from '@/shared/ui/molecules/Field'
import { FormError } from '@/shared/ui/molecules/FormError'
import { Sheet, SheetHeader } from '@/shared/ui/molecules/Sheet'
import { Toggle } from '@/shared/ui/molecules/Toggle'
import {
  emptyLoanForm,
  type LoanCategoryGroup,
  type LoanFormErrors,
  type LoanFormValues,
  loanFormFrom,
  MAX_LOAN_NAME,
  validateLoanForm,
} from '../model/loans'
import styles from './Loans.module.css'

interface LoanSheetProps {
  /** Edits this loan; creates one when absent. */
  loan?: Loan
  categories: LoanCategoryGroup[]
  accounts: Account[]
  onSubmit: (values: LoanFormValues) => Promise<unknown>
  onArchive?: () => Promise<unknown>
  onClose: () => void
}

/** Create or edit a loan card. It never touches a balance: each installment stays an expense. */
export function LoanSheet({ loan, categories, accounts, onSubmit, onArchive, onClose }: LoanSheetProps) {
  const creating = !loan
  const title = creating ? 'Nuevo crédito' : 'Editar crédito'
  const [values, setValues] = useState<LoanFormValues>(() => (loan ? loanFormFrom(loan) : emptyLoanForm()))
  const [errors, setErrors] = useState<LoanFormErrors>({})
  const [serverError, setServerError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const set = <K extends keyof LoanFormValues>(key: K, value: LoanFormValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }))

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true)
    setServerError(null)
    try {
      await action()
      onClose()
    } catch (error) {
      setServerError(describeError(error))
    } finally {
      setBusy(false)
    }
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const found = validateLoanForm(values, creating)
    setErrors(found)
    if (Object.keys(found).length) return
    void run(() => onSubmit(values))
  }

  return (
    <Sheet label={title} onClose={onClose}>
      <SheetHeader onClose={onClose}>
        <h2>{title}</h2>
      </SheetHeader>
      <form onSubmit={submit} noValidate>
        <Field label="Nombre" error={errors.name}>
          <Input
            data-autofocus
            value={values.name}
            maxLength={MAX_LOAN_NAME}
            placeholder="Crédito vehículo"
            autoComplete="off"
            aria-invalid={errors.name ? true : undefined}
            onChange={(event) => set('name', event.target.value)}
          />
        </Field>
        <div className={styles.two}>
          <Field label="Cuota" hint="Lo que te debitan cada mes." error={errors.installmentAmount}>
            <Input
              inputMode="numeric"
              value={values.installmentAmount}
              placeholder="1.200.000"
              autoComplete="off"
              aria-invalid={errors.installmentAmount ? true : undefined}
              onChange={(event) => set('installmentAmount', event.target.value)}
            />
          </Field>
          <Field label="Número de cuotas" error={errors.installmentsTotal}>
            <Input
              inputMode="numeric"
              value={values.installmentsTotal}
              placeholder="60"
              aria-invalid={errors.installmentsTotal ? true : undefined}
              onChange={(event) => set('installmentsTotal', event.target.value)}
            />
          </Field>
        </div>
        <Field label="Primera cuota" hint="Su día es el día de pago de cada mes." error={errors.firstDueOn}>
          <Input
            type="date"
            value={values.firstDueOn}
            aria-invalid={errors.firstDueOn ? true : undefined}
            onChange={(event) => set('firstDueOn', event.target.value)}
          />
        </Field>
        <Field label="Categoría de las cuotas" error={errors.categoryId}>
          <Select
            value={values.categoryId}
            aria-invalid={errors.categoryId ? true : undefined}
            onChange={(event) => set('categoryId', event.target.value)}
          >
            <option value="">Elige una categoría…</option>
            {categories.map((group) => (
              <optgroup key={group.id} label={group.name}>
                {group.options.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
        </Field>
        <Field label="Cuenta que paga" hint="Opcional. Necesaria para agregarlo a próximos pagos." error={errors.accountId}>
          <Select value={values.accountId} onChange={(event) => set('accountId', event.target.value)}>
            <option value="">Sin cuenta</option>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name}
              </option>
            ))}
          </Select>
        </Field>
        {creating ? (
          <Toggle checked={values.addToUpcoming} onChange={(checked) => set('addToUpcoming', checked)}>
            Agregar a próximos pagos
          </Toggle>
        ) : null}
        <FormError>{serverError}</FormError>
        <div className={styles.sheetActions}>
          <Button type="submit" variant="primary" size="big" disabled={busy}>
            {creating ? 'Crear crédito' : 'Guardar cambios'}
          </Button>
          {onArchive ? (
            <Button variant="danger" disabled={busy} onClick={() => void run(onArchive)}>
              Archivar crédito
            </Button>
          ) : null}
        </div>
      </form>
    </Sheet>
  )
}
