import type { Account } from '@/shared/api/types'
import { IconButton, LinkButton } from '@/shared/ui/atoms/Button'
import { Chip } from '@/shared/ui/atoms/Chip'
import { Icon } from '@/shared/ui/atoms/Icon'
import { Input, Select } from '@/shared/ui/atoms/Input'
import { FieldGroup } from '@/shared/ui/molecules/Field'
import { accountColor } from '@/features/accounts/model/accounts'
import type { CategoryInfo, CategoryOptionGroup } from '@/features/categories/model/categories'
import type { SplitLine } from '../model/draft'
import styles from './EntrySheet.module.css'

export function CategoryOptions({ groups }: { groups: CategoryOptionGroup[] }) {
  return (
    <>
      {groups.map((group) => (
        <optgroup key={group.id} label={group.name}>
          {group.options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.name}
            </option>
          ))}
        </optgroup>
      ))}
    </>
  )
}

interface CategoryPickerProps {
  frequent: CategoryInfo[]
  groups: CategoryOptionGroup[]
  value: number | null
  onChange: (id: number) => void
}

/** Frequent categories as chips, every other one in a select. */
export function CategoryPicker({ frequent, groups, value, onChange }: CategoryPickerProps) {
  return (
    <FieldGroup label="Categoría">
      <div className={styles.chips}>
        {frequent.map((category) => (
          <Chip key={category.id} color={category.color} selected={category.id === value} onClick={() => onChange(category.id)}>
            {category.name}
          </Chip>
        ))}
      </div>
      <Select
        aria-label="Otra categoría"
        value=""
        onChange={(event) => {
          if (event.target.value) onChange(Number(event.target.value))
        }}
      >
        <option value="">Otra categoría…</option>
        <CategoryOptions groups={groups} />
      </Select>
    </FieldGroup>
  )
}

interface AccountChipsProps {
  accounts: Account[]
  value: number | null
  onChange: (id: number) => void
}

export function AccountChips({ accounts, value, onChange }: AccountChipsProps) {
  return (
    <FieldGroup label="Cuenta">
      <div className={styles.chips}>
        {accounts.map((account) => (
          <Chip key={account.id} color={accountColor(account)} selected={account.id === value} onClick={() => onChange(account.id)}>
            {account.name}
          </Chip>
        ))}
      </div>
    </FieldGroup>
  )
}

interface SplitLinesProps {
  lines: SplitLine[]
  groups: CategoryOptionGroup[]
  remainingText: string
  assigned: boolean
  onChange: (lines: SplitLine[]) => void
}

export function SplitLines({ lines, groups, remainingText, assigned, onChange }: SplitLinesProps) {
  const update = (index: number, patch: Partial<SplitLine>) =>
    onChange(lines.map((line, i) => (i === index ? { ...line, ...patch } : line)))
  return (
    <div>
      {lines.map((line, index) => (
        <div key={index} className={styles.splitLine}>
          <Input
            inputMode="decimal"
            placeholder="Monto"
            autoComplete="off"
            aria-label={`Monto de la línea ${index + 1}`}
            value={line.amount}
            onChange={(event) => update(index, { amount: event.target.value })}
          />
          <Select
            aria-label={`Categoría de la línea ${index + 1}`}
            value={line.categoryId ?? ''}
            onChange={(event) => update(index, { categoryId: event.target.value ? Number(event.target.value) : null })}
          >
            <option value="">Categoría…</option>
            <CategoryOptions groups={groups} />
          </Select>
          <IconButton label="Quitar línea" onClick={() => onChange(lines.filter((_, i) => i !== index))}>
            <Icon name="x" size={16} />
          </IconButton>
        </div>
      ))}
      <div className={styles.splitFoot}>
        <LinkButton onClick={() => onChange([...lines, { amount: '', categoryId: null }])}>+ Agregar línea</LinkButton>
        <span className={assigned ? styles.assigned : undefined} aria-live="polite">
          {remainingText}
        </span>
      </div>
    </div>
  )
}
