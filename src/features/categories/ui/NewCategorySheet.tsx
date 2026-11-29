import { type FormEvent, useState } from 'react'
import { describeError } from '@/shared/api/errors'
import type { CategoryKind } from '@/shared/api/types'
import { Button } from '@/shared/ui/atoms/Button'
import { Input } from '@/shared/ui/atoms/Input'
import { ColorPicker } from '@/shared/ui/molecules/ColorPicker'
import { Field, FieldGroup } from '@/shared/ui/molecules/Field'
import { FormError } from '@/shared/ui/molecules/FormError'
import { SegmentedControl } from '@/shared/ui/molecules/SegmentedControl'
import { Sheet, SheetHeader } from '@/shared/ui/molecules/Sheet'
import { showToast } from '@/shared/ui/molecules/toast-store'
import { useCreateCategory } from '../api/mutations'
import { GROUP_PALETTE } from '../model/categories'
import { KIND_TABS, MAX_CATEGORY_NAME, validateCategoryName } from '../model/manage'

interface NewCategorySheetProps {
  /** Adds a category to this group; without it, creates a new group. */
  parent?: { id: number; name: string }
  kind: CategoryKind
  onClose: () => void
}

export function NewCategorySheet({ parent, kind: initialKind, onClose }: NewCategorySheetProps) {
  const [name, setName] = useState('')
  const [kind, setKind] = useState<CategoryKind>(initialKind)
  const [color, setColor] = useState<string>(GROUP_PALETTE[0])
  const [nameError, setNameError] = useState<string | null>(null)
  const create = useCreateCategory()
  const title = parent ? `Nueva categoría en ${parent.name}` : 'Nuevo grupo'

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const problem = validateCategoryName(name)
    setNameError(problem)
    if (problem) return
    create.mutate(parent ? { name: name.trim(), parent_id: parent.id } : { name: name.trim(), kind, color }, {
      onSuccess: () => {
        onClose()
        showToast({ message: parent ? 'Categoría creada' : 'Grupo creado' })
      },
    })
  }

  return (
    <Sheet label={title} onClose={onClose}>
      <SheetHeader onClose={onClose}>
        <h2>{title}</h2>
      </SheetHeader>
      <form onSubmit={submit} noValidate>
        <Field label="Nombre" error={nameError}>
          <Input
            data-autofocus
            value={name}
            maxLength={MAX_CATEGORY_NAME}
            autoComplete="off"
            onChange={(event) => setName(event.target.value)}
            aria-invalid={nameError ? true : undefined}
          />
        </Field>
        {parent ? null : (
          <>
            <FieldGroup label="Tipo">
              <SegmentedControl label="Tipo" options={KIND_TABS} value={kind} onChange={setKind} />
            </FieldGroup>
            <FieldGroup label="Color de la línea">
              <ColorPicker label="Color de la línea" colors={GROUP_PALETTE} value={color} onChange={setColor} />
            </FieldGroup>
          </>
        )}
        <FormError>{create.error ? describeError(create.error) : null}</FormError>
        <Button type="submit" variant="primary" size="big" disabled={create.isPending}>
          Crear
        </Button>
      </form>
    </Sheet>
  )
}
