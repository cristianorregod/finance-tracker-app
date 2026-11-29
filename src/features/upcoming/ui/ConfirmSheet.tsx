import { type FormEvent, useState } from 'react'
import { describeError } from '@/shared/api/errors'
import type { ConfirmOccurrenceBody } from '@/shared/api/types'
import { formatDayWithYear } from '@/shared/lib/dates'
import { Button } from '@/shared/ui/atoms/Button'
import { Input } from '@/shared/ui/atoms/Input'
import { Field } from '@/shared/ui/molecules/Field'
import { FormError } from '@/shared/ui/molecules/FormError'
import { KeyValue } from '@/shared/ui/molecules/KeyValue'
import { Sheet, SheetHeader } from '@/shared/ui/molecules/Sheet'
import {
  type ConfirmFormErrors,
  confirmForm,
  type RecurrenceItem,
  toConfirmBody,
  type UpcomingRow,
  validateConfirmForm,
} from '../model/upcoming'
import styles from './Upcoming.module.css'

interface ConfirmSheetProps {
  item: RecurrenceItem
  row: UpcomingRow
  onConfirm: (body: ConfirmOccurrenceBody) => Promise<unknown>
  onLink: () => Promise<unknown>
  onSkip: () => Promise<unknown>
  onClose: () => void
}

/** ?pago=: record an occurrence with another amount or date, link the match or skip it. */
export function ConfirmSheet({ item, row, onConfirm, onLink, onSkip, onClose }: ConfirmSheetProps) {
  const [values, setValues] = useState(() => confirmForm(item))
  const [errors, setErrors] = useState<ConfirmFormErrors>({})
  const [serverError, setServerError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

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
    const found = validateConfirmForm(values, item.currency)
    setErrors(found)
    if (Object.keys(found).length) return
    void run(() => onConfirm(toConfirmBody(values, item.currency)))
  }

  return (
    <Sheet label={item.name} onClose={onClose}>
      <SheetHeader onClose={onClose}>
        <h2>{item.name}</h2>
      </SheetHeader>
      <div className={styles.sheetFigures}>
        <KeyValue label={item.overdue ? 'Vencía' : 'Vence'}>{formatDayWithYear(item.due_on)}</KeyValue>
        {row.meta ? <KeyValue label="Detalle">{row.meta}</KeyValue> : null}
      </div>
      {row.match ? (
        <>
          <p className="small">{row.match}</p>
          <Button size="sm" variant="primary" disabled={busy} onClick={() => void run(onLink)}>
            Es este
          </Button>
        </>
      ) : null}
      <form onSubmit={submit} noValidate>
        <div className={styles.two}>
          <Field label="Monto" error={errors.amount}>
            <Input
              data-autofocus
              inputMode="decimal"
              autoComplete="off"
              value={values.amount}
              aria-invalid={errors.amount ? true : undefined}
              onChange={(event) => setValues({ ...values, amount: event.target.value })}
            />
          </Field>
          <Field label="Fecha" error={errors.date}>
            <Input
              type="date"
              value={values.date}
              aria-invalid={errors.date ? true : undefined}
              onChange={(event) => setValues({ ...values, date: event.target.value })}
            />
          </Field>
        </div>
        <Field label="Descripción" hint="Opcional: si la dejas vacía se usa la de la plantilla.">
          <Input
            value={values.description}
            maxLength={120}
            autoComplete="off"
            onChange={(event) => setValues({ ...values, description: event.target.value })}
          />
        </Field>
        <FormError>{serverError}</FormError>
        <div className={styles.sheetActions}>
          <Button type="submit" variant="primary" size="big" disabled={busy}>
            Confirmar
          </Button>
          <Button disabled={busy} onClick={() => void run(onSkip)}>
            Omitir este pago
          </Button>
        </div>
      </form>
    </Sheet>
  )
}
