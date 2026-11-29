import { type FormEvent, useState } from 'react'
import { describeError } from '@/shared/api/errors'
import type { CategoryGroup } from '@/shared/api/types'
import { Button } from '@/shared/ui/atoms/Button'
import { Input, Select } from '@/shared/ui/atoms/Input'
import { Pill } from '@/shared/ui/atoms/Pill'
import { ColorPicker } from '@/shared/ui/molecules/ColorPicker'
import { Field, FieldGroup } from '@/shared/ui/molecules/Field'
import { FormError } from '@/shared/ui/molecules/FormError'
import { Sheet, SheetHeader } from '@/shared/ui/molecules/Sheet'
import { showToast } from '@/shared/ui/molecules/toast-store'
import { useMergeCategory, useSetCategoryArchived, useUpdateCategory } from '../api/mutations'
import { GROUP_PALETTE, groupColor } from '../model/categories'
import { type ManagedCategory, MAX_CATEGORY_NAME, mergeTargets, validateCategoryName } from '../model/manage'
import styles from './Categories.module.css'

interface CategorySheetProps {
  category: ManagedCategory
  groups: CategoryGroup[]
  onClose: () => void
}

/** Rename (and recolour a group), archive or unarchive, or merge a category into another. */
export function CategorySheet({ category, groups, onClose }: CategorySheetProps) {
  const [name, setName] = useState(category.name)
  const [color, setColor] = useState(
    category.color ?? groupColor({ id: category.id, name: category.name, color: null }),
  )
  const [nameError, setNameError] = useState<string | null>(null)
  const [targetId, setTargetId] = useState('')
  const [error, setError] = useState<string | null>(null)
  const update = useUpdateCategory()
  const setArchived = useSetCategoryArchived()
  const merge = useMergeCategory()
  const targets = mergeTargets(groups, category)
  const target = targets.find((t) => String(t.id) === targetId)
  const busy = update.isPending || setArchived.isPending || merge.isPending
  const fail = (e: unknown) => setError(describeError(e))

  const rename = (event: FormEvent) => {
    event.preventDefault()
    const problem = validateCategoryName(name)
    setNameError(problem)
    if (problem) return
    update.mutate(
      { id: category.id, body: category.isGroup ? { name: name.trim(), color } : { name: name.trim() } },
      {
        onSuccess: () => {
          onClose()
          showToast({ message: 'Categoría actualizada' })
        },
        onError: fail,
      },
    )
  }

  const toggleArchived = () =>
    setArchived.mutate(
      { id: category.id, archived: !category.isArchived },
      {
        onSuccess: () => {
          onClose()
          showToast({ message: category.isArchived ? 'Categoría restaurada' : 'Categoría archivada' })
        },
        onError: fail,
      },
    )

  const mergeInto = () => {
    if (!target) return
    merge.mutate(
      { id: category.id, targetId: target.id },
      {
        onSuccess: () => {
          onClose()
          showToast({ message: `${category.name} se combinó con ${target.label}` })
        },
        onError: fail,
      },
    )
  }

  return (
    <Sheet label={`Editar ${category.name}`} onClose={onClose}>
      <SheetHeader onClose={onClose}>
        <h2>
          {category.isGroup ? 'Grupo' : 'Categoría'} {category.isArchived ? <Pill>Archivada</Pill> : null}
        </h2>
      </SheetHeader>
      <form onSubmit={rename} noValidate>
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
        {category.isGroup ? (
          <FieldGroup label="Color de la línea">
            <ColorPicker label="Color de la línea" colors={GROUP_PALETTE} value={color} onChange={setColor} />
          </FieldGroup>
        ) : null}
        <div className={styles.row2}>
          <Button type="submit" variant="primary" disabled={busy}>
            Guardar
          </Button>
        </div>
      </form>

      {!category.isArchived ? (
        <div className={styles.section}>
          <h3>Combinar con otra</h3>
          <p className={styles.hint}>
            {category.hasChildren
              ? 'Sus categorías y movimientos pasan al grupo elegido.'
              : 'Sus movimientos pasan a la categoría elegida.'}{' '}
            Después queda archivada.
          </p>
          <div className={styles.row2}>
            <Select aria-label="Combinar con" value={targetId} onChange={(event) => setTargetId(event.target.value)}>
              <option value="">Elige el destino…</option>
              {targets.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </Select>
            <Button onClick={mergeInto} disabled={!target || busy}>
              Combinar
            </Button>
          </div>
        </div>
      ) : null}

      <div className={styles.section}>
        <h3>{category.isArchived ? 'Restaurar' : 'Archivar'}</h3>
        <p className={styles.hint}>
          {category.isArchived
            ? 'Vuelve a aparecer al registrar movimientos.'
            : 'Deja de aparecer al registrar movimientos; los movimientos existentes la conservan.'}
          {category.isGroup && !category.isArchived ? ' Sus categorías también se archivan.' : ''}
        </p>
        <div className={styles.row2}>
          <Button variant={category.isArchived ? 'default' : 'danger'} onClick={toggleArchived} disabled={busy}>
            {category.isArchived ? 'Desarchivar' : 'Archivar'}
          </Button>
        </div>
      </div>
      <FormError>{error}</FormError>
    </Sheet>
  )
}
