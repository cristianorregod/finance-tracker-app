import { type FormEvent, useState } from 'react'
import { describeError } from '@/shared/api/errors'
import type { Account, AccountType } from '@/shared/api/types'
import { Button } from '@/shared/ui/atoms/Button'
import { Input, Select } from '@/shared/ui/atoms/Input'
import { ColorPicker } from '@/shared/ui/molecules/ColorPicker'
import { Field, FieldGroup } from '@/shared/ui/molecules/Field'
import { FormError } from '@/shared/ui/molecules/FormError'
import { SegmentedControl } from '@/shared/ui/molecules/SegmentedControl'
import { Sheet, SheetHeader } from '@/shared/ui/molecules/Sheet'
import { Toggle } from '@/shared/ui/molecules/Toggle'
import {
  type AccountFormErrors,
  type AccountFormValues,
  accountFormFrom,
  emptyAccountForm,
  MAX_ACCOUNT_NAME,
  validateAccountForm,
} from '../model/account-form'
import { ACCOUNT_COLORS, ACCOUNT_TYPE_LABELS, ACCOUNT_TYPES, accountColor } from '../model/accounts'
import styles from './Accounts.module.css'

const CURRENCIES = [
  { value: 'COP', label: 'Pesos (COP)' },
  { value: 'USD', label: 'Dólares (USD)' },
] as const

interface AccountFormSheetProps {
  /** Edits this account; creates a new one when absent. */
  account?: Account
  /** Number of existing accounts, to suggest the next palette colour. */
  existingCount?: number
  onSubmit: (values: AccountFormValues) => Promise<unknown>
  onClose: () => void
}

export function AccountFormSheet({ account, existingCount = 0, onSubmit, onClose }: AccountFormSheetProps) {
  const creating = !account
  const [values, setValues] = useState<AccountFormValues>(() =>
    account
      ? accountFormFrom(account, accountColor(account))
      : emptyAccountForm(ACCOUNT_COLORS[existingCount % ACCOUNT_COLORS.length] ?? ACCOUNT_COLORS[0]),
  )
  const [errors, setErrors] = useState<AccountFormErrors>({})
  const [serverError, setServerError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const card = values.type === 'credit_card'
  const set = <K extends keyof AccountFormValues>(key: K, value: AccountFormValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }))

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const found = validateAccountForm(values, creating)
    setErrors(found)
    if (Object.keys(found).length) return
    setSaving(true)
    setServerError(null)
    try {
      await onSubmit(values)
      onClose()
    } catch (error) {
      setServerError(describeError(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet label={creating ? 'Nueva cuenta' : 'Editar cuenta'} onClose={onClose}>
      <SheetHeader onClose={onClose}>
        <h2>{creating ? 'Nueva cuenta' : 'Editar cuenta'}</h2>
      </SheetHeader>
      <form onSubmit={(event) => void submit(event)} noValidate>
        <Field label="Nombre" error={errors.name}>
          <Input
            data-autofocus
            value={values.name}
            maxLength={MAX_ACCOUNT_NAME}
            placeholder={card ? 'Tarjeta Visa' : values.type === 'fund' ? 'Fondo Viaje' : 'Banco A'}
            autoComplete="off"
            onChange={(event) => set('name', event.target.value)}
            aria-invalid={errors.name ? true : undefined}
          />
        </Field>
        <div className={styles.two}>
          <Field label="Tipo">
            <Select value={values.type} onChange={(event) => set('type', event.target.value as AccountType)}>
              {ACCOUNT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {ACCOUNT_TYPE_LABELS[type]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Entidad" error={errors.institution}>
            <Input
              value={values.institution}
              placeholder="Opcional"
              autoComplete="off"
              onChange={(event) => set('institution', event.target.value)}
            />
          </Field>
        </div>
        <FieldGroup label="Moneda">
          <SegmentedControl
            label="Moneda"
            options={CURRENCIES}
            value={values.currency}
            onChange={(currency) => set('currency', currency)}
          />
        </FieldGroup>
        {card ? (
          <>
            <Field label="Cupo" error={errors.creditLimit}>
              <Input
                inputMode="decimal"
                value={values.creditLimit}
                placeholder="8.000.000"
                autoComplete="off"
                onChange={(event) => set('creditLimit', event.target.value)}
                aria-invalid={errors.creditLimit ? true : undefined}
              />
            </Field>
            <div className={styles.two}>
              <Field label="Día de corte" error={errors.statementDay}>
                <Input
                  inputMode="numeric"
                  value={values.statementDay}
                  placeholder="20"
                  onChange={(event) => set('statementDay', event.target.value)}
                  aria-invalid={errors.statementDay ? true : undefined}
                />
              </Field>
              <Field label="Día de pago" error={errors.paymentDueDay}>
                <Input
                  inputMode="numeric"
                  value={values.paymentDueDay}
                  placeholder="5"
                  onChange={(event) => set('paymentDueDay', event.target.value)}
                  aria-invalid={errors.paymentDueDay ? true : undefined}
                />
              </Field>
            </div>
          </>
        ) : null}
        {creating ? (
          <Field
            label={card ? 'Deuda actual' : 'Saldo actual'}
            hint="Se registra como un ajuste “Saldo inicial” con fecha de hoy."
            error={errors.openingBalance}
          >
            <Input
              inputMode="decimal"
              value={values.openingBalance}
              placeholder="0"
              autoComplete="off"
              onChange={(event) => set('openingBalance', event.target.value)}
              aria-invalid={errors.openingBalance ? true : undefined}
            />
          </Field>
        ) : null}
        <Field
          label="Alias"
          hint="Separados por coma. Sirven para reconocer la cuenta al dictar un gasto o en Apple Pay: visa, bdb, 1234."
          error={errors.aliases}
        >
          <Input
            value={values.aliases}
            placeholder="Opcional"
            autoComplete="off"
            autoCapitalize="none"
            onChange={(event) => set('aliases', event.target.value)}
            aria-invalid={errors.aliases ? true : undefined}
          />
        </Field>
        <FieldGroup label="Color">
          <ColorPicker
            label="Color"
            colors={ACCOUNT_COLORS}
            value={values.color}
            onChange={(color) => set('color', color)}
          />
        </FieldGroup>
        <Toggle checked={values.includeInNetWorth} onChange={(checked) => set('includeInNetWorth', checked)}>
          Sumar al patrimonio
        </Toggle>
        <FormError>{serverError}</FormError>
        <Button type="submit" variant="primary" size="big" disabled={saving}>
          {creating ? 'Crear cuenta' : 'Guardar cambios'}
        </Button>
      </form>
    </Sheet>
  )
}
