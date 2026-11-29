import { type FormEvent, useState } from 'react'
import { describeError } from '@/shared/api/errors'
import type { Account, CategoryGroup, Frequency, Recurrence } from '@/shared/api/types'
import { Button } from '@/shared/ui/atoms/Button'
import { Input, Select } from '@/shared/ui/atoms/Input'
import { Field, FieldGroup } from '@/shared/ui/molecules/Field'
import { FormError } from '@/shared/ui/molecules/FormError'
import { SegmentedControl } from '@/shared/ui/molecules/SegmentedControl'
import { Sheet, SheetHeader } from '@/shared/ui/molecules/Sheet'
import { Toggle } from '@/shared/ui/molecules/Toggle'
import { selectableCategories } from '@/features/categories/model/categories'
import {
  emptyRecurrenceForm,
  FREQUENCIES,
  FREQUENCY_LABELS,
  KIND_OPTIONS,
  MAX_RECURRENCE_NAME,
  type RecurrenceFormErrors,
  type RecurrenceFormValues,
  recurrenceFormFrom,
  validateRecurrenceForm,
} from '../model/recurrences'
import styles from './Upcoming.module.css'

interface RecurrenceSheetProps {
  /** Edits this template; creates one when absent. */
  recurrence?: Recurrence
  accounts: Account[]
  groups: CategoryGroup[]
  today: string
  onSubmit: (values: RecurrenceFormValues, currency: string) => Promise<unknown>
  onDelete?: () => void
  onClose: () => void
}

/** A recurrence template: what, how much, from which account and on which days. */
export function RecurrenceSheet({ recurrence, accounts, groups, today, onSubmit, onDelete, onClose }: RecurrenceSheetProps) {
  const creating = !recurrence
  const title = creating ? 'Nueva plantilla' : 'Editar plantilla'
  const [values, setValues] = useState<RecurrenceFormValues>(() =>
    recurrence ? recurrenceFormFrom(recurrence) : emptyRecurrenceForm(today),
  )
  const [errors, setErrors] = useState<RecurrenceFormErrors>({})
  const [serverError, setServerError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const account = accounts.find((item) => String(item.id) === values.accountId)
  const currency = account?.currency ?? recurrence?.currency ?? 'COP'
  const transfer = values.kind === 'transfer'
  const loan = Boolean(recurrence?.loan_id)
  const set = <K extends keyof RecurrenceFormValues>(key: K, value: RecurrenceFormValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }))

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const found = validateRecurrenceForm(values, currency)
    setErrors(found)
    if (Object.keys(found).length) return
    setSaving(true)
    setServerError(null)
    try {
      await onSubmit(values, currency)
      onClose()
    } catch (error) {
      setServerError(describeError(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet label={title} onClose={onClose}>
      <SheetHeader onClose={onClose}>
        <h2>{title}</h2>
      </SheetHeader>
      <form onSubmit={(event) => void submit(event)} noValidate>
        {loan ? (
          <p className="muted small">Es la cuota de un crédito: se registra como gasto.</p>
        ) : (
          <FieldGroup label="Tipo">
            <SegmentedControl
              label="Tipo"
              options={KIND_OPTIONS}
              value={values.kind}
              onChange={(kind) => setValues((current) => ({ ...current, kind, categoryId: '' }))}
            />
          </FieldGroup>
        )}
        <Field label="Nombre" error={errors.name}>
          <Input
            data-autofocus
            value={values.name}
            maxLength={MAX_RECURRENCE_NAME}
            placeholder={values.kind === 'income' ? 'Salario' : transfer ? 'Aporte al fondo' : 'Arriendo'}
            autoComplete="off"
            aria-invalid={errors.name ? true : undefined}
            onChange={(event) => set('name', event.target.value)}
          />
        </Field>
        <Field label={`Monto en ${currency}`} error={errors.amount}>
          <Input
            inputMode="decimal"
            value={values.amount}
            placeholder="0"
            autoComplete="off"
            aria-invalid={errors.amount ? true : undefined}
            onChange={(event) => set('amount', event.target.value)}
          />
        </Field>
        <Toggle checked={values.isEstimate} onChange={(checked) => set('isEstimate', checked)}>
          Es un valor aproximado (servicios)
        </Toggle>
        <div className={styles.two}>
          <Field label={transfer ? 'Desde' : 'Cuenta'} error={errors.accountId}>
            <Select value={values.accountId} onChange={(event) => set('accountId', event.target.value)}>
              <option value="">Elige…</option>
              {accounts.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </Select>
          </Field>
          {transfer ? (
            <Field label="Hacia" error={errors.toAccountId}>
              <Select value={values.toAccountId} onChange={(event) => set('toAccountId', event.target.value)}>
                <option value="">Elige…</option>
                {accounts.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </Select>
            </Field>
          ) : (
            <Field label="Categoría" error={errors.categoryId}>
              <Select value={values.categoryId} onChange={(event) => set('categoryId', event.target.value)}>
                <option value="">Elige…</option>
                {selectableCategories(groups, values.kind === 'income' ? 'income' : 'expense').map((group) => (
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
          )}
        </div>
        <div className={styles.two}>
          <Field label="Frecuencia">
            <Select value={values.frequency} onChange={(event) => set('frequency', event.target.value as Frequency)}>
              {FREQUENCIES.map((frequency) => (
                <option key={frequency} value={frequency}>
                  {FREQUENCY_LABELS[frequency]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Primera fecha" error={errors.anchorOn}>
            <Input type="date" value={values.anchorOn} onChange={(event) => set('anchorOn', event.target.value)} />
          </Field>
        </div>
        {values.frequency === 'monthly' ? (
          <Field label="Día del mes" hint="Vacío: el día de la primera fecha. 31 es el último día." error={errors.firstDay}>
            <Input inputMode="numeric" value={values.firstDay} onChange={(event) => set('firstDay', event.target.value)} />
          </Field>
        ) : null}
        {values.frequency === 'semimonthly' ? (
          <>
            <div className={styles.two}>
              <Field label="Primer día">
                <Input
                  inputMode="numeric"
                  value={values.firstDay}
                  placeholder="15"
                  onChange={(event) => set('firstDay', event.target.value)}
                />
              </Field>
              <Field label="Segundo día" hint="31 es el último día.">
                <Input
                  inputMode="numeric"
                  value={values.secondDay}
                  placeholder="31"
                  onChange={(event) => set('secondDay', event.target.value)}
                />
              </Field>
            </div>
            {errors.firstDay ? <p className="neg small">{errors.firstDay}</p> : null}
          </>
        ) : null}
        <Field label="Termina" hint="Opcional." error={errors.endsOn}>
          <Input type="date" value={values.endsOn} onChange={(event) => set('endsOn', event.target.value)} />
        </Field>
        {!creating ? (
          <Toggle checked={values.isActive} onChange={(checked) => set('isActive', checked)}>
            Activa (aparece en próximos pagos)
          </Toggle>
        ) : null}
        <FormError>{serverError}</FormError>
        <div className={styles.sheetActions}>
          <Button type="submit" variant="primary" size="big" disabled={saving}>
            {creating ? 'Crear plantilla' : 'Guardar cambios'}
          </Button>
          {onDelete ? (
            <Button variant="danger" disabled={saving} onClick={onDelete}>
              Eliminar plantilla
            </Button>
          ) : null}
        </div>
      </form>
    </Sheet>
  )
}
