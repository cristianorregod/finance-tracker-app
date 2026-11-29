import { type FormEvent, useState } from 'react'
import { describeError } from '@/shared/api/errors'
import type { CategoryGroup, FundCategory, ReplaceFundCategoriesBody } from '@/shared/api/types'
import { Button } from '@/shared/ui/atoms/Button'
import { Input } from '@/shared/ui/atoms/Input'
import { Field } from '@/shared/ui/molecules/Field'
import { FormError } from '@/shared/ui/molecules/FormError'
import { Sheet, SheetHeader } from '@/shared/ui/molecules/Sheet'
import { linkChoices } from '../model/funds'
import styles from './Accounts.module.css'

interface FundLinksSheetProps {
  fundName: string
  links: FundCategory[]
  groups: CategoryGroup[]
  onSubmit: (body: ReplaceFundCategoriesBody) => Promise<unknown>
  onClose: () => void
}

/** "Categorías que cubre": the expense categories (or whole groups) whose spending comes out of the fund. */
export function FundLinksSheet({ fundName, links, groups, onSubmit, onClose }: FundLinksSheetProps) {
  const original = links.filter((link) => link.ends_on === null).map((link) => link.category_id)
  const [selected, setSelected] = useState<Set<number>>(() => new Set(original))
  const [startsOn, setStartsOn] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const added = [...selected].some((id) => !original.includes(id))

  const toggle = (id: number, checked: boolean) => {
    const next = new Set(selected)
    if (checked) next.add(id)
    else next.delete(id)
    setSelected(next)
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await onSubmit({ category_ids: [...selected], starts_on: startsOn || null })
      onClose()
    } catch (failure) {
      setError(describeError(failure))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet label="Categorías que cubre" onClose={onClose}>
      <SheetHeader onClose={onClose}>
        <h2>Categorías que cubre</h2>
      </SheetHeader>
      <form onSubmit={(event) => void submit(event)} noValidate>
        <p className="muted small">
          El gasto en estas categorías sale de {fundName}, con cualquier cuenta que lo pagues. Cubre un grupo entero o
          algunas de sus categorías, no ambos. Quitar una categoría cierra el vínculo con fecha de hoy.
        </p>
        {linkChoices(groups, selected).map((group) => (
          <fieldset key={group.id} className={styles.linkGroup}>
            <legend className="visually-hidden">{group.name}</legend>
            <h3 aria-hidden="true">{group.name}</h3>
            {group.options.map((option) => (
              <label key={option.id} className={styles.linkOption}>
                <input
                  type="checkbox"
                  checked={selected.has(option.id)}
                  disabled={option.disabledReason !== null}
                  onChange={(event) => toggle(option.id, event.target.checked)}
                />
                <span>
                  {option.label}
                  {option.disabledReason ? <small> · {option.disabledReason}</small> : null}
                </span>
              </label>
            ))}
          </fieldset>
        ))}
        {added ? (
          <Field label="Desde" hint="Vacío: desde el inicio del periodo actual.">
            <Input type="date" value={startsOn} onChange={(event) => setStartsOn(event.target.value)} />
          </Field>
        ) : null}
        <FormError>{error}</FormError>
        <Button type="submit" variant="primary" size="big" disabled={saving}>
          Guardar categorías
        </Button>
      </form>
    </Sheet>
  )
}
