import type { CSSProperties, FormEvent } from 'react'
import { formatShort } from '@/shared/lib/money'
import { Select } from '@/shared/ui/atoms/Input'
import { EmptyState, Panel } from '@/shared/ui/molecules/Panel'
import type { LineGroup } from '../model/budget'
import type { DraftErrors, DraftGroup, LineChoiceGroup, LineDraft } from '../model/draft'
import { BudgetLineRow, LineEditor } from './BudgetLineRow'
import styles from './Budgets.module.css'

interface GroupHeadProps {
  name: string
  color: string
  figure?: string
}

function GroupHead({ name, color, figure }: GroupHeadProps) {
  return (
    <div className={styles.groupHead} style={{ '--c': color } as CSSProperties}>
      <i aria-hidden="true" />
      <h2>{name}</h2>
      {figure ? <span className="muted small">{figure}</span> : null}
    </div>
  )
}

interface ViewProps {
  groups: LineGroup[]
  onOpenLine: (categoryId: number) => void
}

/** The period's lines by group, each group on its metro line. */
export function BudgetLinesView({ groups, onOpenLine }: ViewProps) {
  if (groups.length === 0) {
    return (
      <Panel>
        <EmptyState>
          Este periodo aún no tiene líneas. Usa “Editar montos” o crea una desde “Sin presupuestar”.
        </EmptyState>
      </Panel>
    )
  }
  return (
    <Panel>
      <div className={styles.groups}>
        {groups.map((group) => (
          <section key={group.id} className={styles.group} aria-label={group.name}>
            <GroupHead
              name={group.name}
              color={group.color}
              figure={`${formatShort(group.spent)} de ${formatShort(group.limit)}`}
            />
            {group.lines.map((line) => (
              <BudgetLineRow
                key={line.category_id}
                line={line}
                label={line.is_group ? 'Todo el grupo' : line.name}
                color={group.color}
                onOpen={() => onOpenLine(line.category_id)}
              />
            ))}
          </section>
        ))}
      </div>
    </Panel>
  )
}

interface EditorProps {
  formId: string
  groups: DraftGroup[]
  choices: LineChoiceGroup[]
  errors: DraftErrors
  onChange: (row: LineDraft) => void
  onAdd: (categoryId: number) => void
  onSubmit: () => void
}

/** "Editar montos": every line editable in place, plus a picker to add a category or group. */
export function BudgetLinesEditor({ formId, groups, choices, errors, onChange, onAdd, onSubmit }: EditorProps) {
  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSubmit()
  }
  return (
    <Panel>
      <form id={formId} onSubmit={submit} noValidate>
        <div className={styles.groups}>
          {groups.map((group) => (
            <section key={group.id} className={styles.group} aria-label={group.name}>
              <GroupHead name={group.name} color={group.color} />
              {group.rows.map(({ row, label }) => (
                <LineEditor
                  key={row.categoryId}
                  row={row}
                  label={label === 'Todo el grupo' ? `Todo ${group.name}` : label}
                  error={errors.rows[row.categoryId]}
                  onChange={onChange}
                />
              ))}
            </section>
          ))}
        </div>
        <label className={styles.add}>
          <span className="visually-hidden">Agregar línea</span>
          <Select
            value=""
            onChange={(event) => {
              const id = Number(event.target.value)
              if (id) onAdd(id)
            }}
          >
            <option value="">+ Agregar línea…</option>
            {choices.map((group) => (
              <optgroup key={group.id} label={group.name}>
                {group.options.map((option) => (
                  <option key={option.id} value={option.id} disabled={option.disabledReason !== null}>
                    {option.disabledReason ? `${option.label} (${option.disabledReason.toLowerCase()})` : option.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
        </label>
        <p className={styles.note}>
          Deja un monto vacío o en cero para quitar la línea. Un grupo lleva una línea para todo el grupo o líneas por
          categoría, nunca ambas.
        </p>
      </form>
    </Panel>
  )
}
