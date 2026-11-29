import { type FormEvent, useState } from 'react'
import { describeError } from '@/shared/api/errors'
import type { BudgetSettings } from '@/shared/api/types'
import { Button } from '@/shared/ui/atoms/Button'
import { Input } from '@/shared/ui/atoms/Input'
import { Field } from '@/shared/ui/molecules/Field'
import { FormError } from '@/shared/ui/molecules/FormError'
import { EmptyState, Panel } from '@/shared/ui/molecules/Panel'
import { showToast } from '@/shared/ui/molecules/toast-store'
import { useBudgetSettings, useUpdateBudgetSettings } from '../api/queries'
import {
  MAX_FIXED_RAMP_DAYS,
  MAX_START_DAY,
  periodDescription,
  type SettingsErrors,
  settingsForm,
  toSettingsBody,
  validateSettings,
} from '../model/settings'
import styles from './Budgets.module.css'

function SettingsForm({ settings }: { settings: BudgetSettings }) {
  const update = useUpdateBudgetSettings()
  const [form, setForm] = useState(() => settingsForm(settings))
  const [errors, setErrors] = useState<SettingsErrors>({})
  const startDay = Number(form.startDay)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const found = validateSettings(form)
    setErrors(found)
    if (Object.keys(found).length) return
    update.mutate(toSettingsBody(form), { onSuccess: () => showToast({ message: 'Ajustes del presupuesto guardados' }) })
  }

  return (
    <form onSubmit={submit} noValidate>
      <div className={styles.two}>
        <Field label="Día de inicio" error={errors.startDay}>
          <Input
            inputMode="numeric"
            value={form.startDay}
            aria-invalid={errors.startDay ? true : undefined}
            onChange={(event) => setForm({ ...form, startDay: event.target.value })}
          />
        </Field>
        <Field label="Días de gastos fijos" error={errors.rampDays}>
          <Input
            inputMode="numeric"
            value={form.rampDays}
            aria-invalid={errors.rampDays ? true : undefined}
            onChange={(event) => setForm({ ...form, rampDays: event.target.value })}
          />
        </Field>
      </div>
      <p className={styles.note}>
        {Number.isInteger(startDay) && startDay >= 1 && startDay <= MAX_START_DAY
          ? periodDescription(startDay)
          : `El día de inicio va del 1 al ${MAX_START_DAY}.`}{' '}
        El ritmo cuenta completos los gastos fijos en los primeros días (hasta {MAX_FIXED_RAMP_DAYS}).
      </p>
      <FormError>{update.error ? describeError(update.error) : null}</FormError>
      <Button type="submit" size="sm" disabled={update.isPending}>
        Guardar
      </Button>
    </form>
  )
}

/** Ajustes › Presupuesto: the day each period starts and the fixed-spending ramp. */
export function BudgetSettingsPanel() {
  const settings = useBudgetSettings()
  return (
    <Panel title="Presupuesto">
      {settings.data ? (
        <SettingsForm key={`${settings.data.start_day}-${settings.data.fixed_ramp_days}`} settings={settings.data} />
      ) : (
        <EmptyState>{settings.error ? describeError(settings.error) : 'Cargando…'}</EmptyState>
      )}
    </Panel>
  )
}
