import { type CSSProperties, useState } from 'react'
import { describeError } from '@/shared/api/errors'
import type { CategoryKind } from '@/shared/api/types'
import { cx } from '@/shared/lib/cx'
import { Button, LinkButton } from '@/shared/ui/atoms/Button'
import { Pill } from '@/shared/ui/atoms/Pill'
import { PageHeader } from '@/shared/ui/molecules/PageHeader'
import { EmptyState, Panel } from '@/shared/ui/molecules/Panel'
import { SegmentedControl } from '@/shared/ui/molecules/SegmentedControl'
import { Toggle } from '@/shared/ui/molecules/Toggle'
import { useCategories } from '../api/queries'
import { groupColor } from '../model/categories'
import { findManaged, KIND_TABS } from '../model/manage'
import styles from './Categories.module.css'
import { CategorySheet } from './CategorySheet'
import { NewCategorySheet } from './NewCategorySheet'

type Editing = { type: 'edit'; id: number } | { type: 'new'; parent?: { id: number; name: string } } | null

/** The category tree: groups are metro lines, categories their stations. */
export function CategoriesPage() {
  const categories = useCategories()
  const [kind, setKind] = useState<CategoryKind>('expense')
  const [showArchived, setShowArchived] = useState(false)
  const [editing, setEditing] = useState<Editing>(null)
  const groups = categories.data ?? []
  const visible = groups.filter((group) => group.kind === kind && (showArchived || !group.is_archived))
  const edited = editing?.type === 'edit' ? findManaged(groups, editing.id) : undefined

  return (
    <>
      <PageHeader
        title="Categorías"
        sub="Cada grupo es una línea de color; sus categorías, las estaciones."
        back={{ to: '/ajustes', label: 'Ajustes', mobileOnly: true }}
        actions={
          <Button size="sm" onClick={() => setEditing({ type: 'new' })}>
            + Nuevo grupo
          </Button>
        }
      />
      <div className={styles.toolbar}>
        <SegmentedControl label="Tipo de categoría" options={KIND_TABS} value={kind} onChange={setKind} />
        <Toggle checked={showArchived} onChange={setShowArchived}>
          Mostrar archivadas
        </Toggle>
      </div>
      <Panel>
        {categories.error ? (
          <EmptyState>{describeError(categories.error)}</EmptyState>
        ) : categories.isPending ? (
          <EmptyState>Cargando…</EmptyState>
        ) : visible.length === 0 ? (
          <EmptyState>No hay grupos de este tipo.</EmptyState>
        ) : (
          <div className={styles.groups}>
            {visible.map((group) => {
              const children = group.children.filter((child) => showArchived || !child.is_archived)
              return (
                <div key={group.id} className={styles.group}>
                  <button
                    type="button"
                    className={cx(styles.head, group.is_archived && styles.archived)}
                    style={{ '--c': groupColor(group) } as CSSProperties}
                    onClick={() => setEditing({ type: 'edit', id: group.id })}
                    aria-label={`Editar grupo ${group.name}`}
                  >
                    <i aria-hidden="true" />
                    <h2>{group.name}</h2>
                    {group.is_archived ? <Pill>Archivada</Pill> : <span className="muted small">{children.length || ''}</span>}
                  </button>
                  {children.map((child) => (
                    <button
                      key={child.id}
                      type="button"
                      className={cx(styles.row, child.is_archived && styles.archived)}
                      onClick={() => setEditing({ type: 'edit', id: child.id })}
                    >
                      <span>{child.name}</span>
                      {child.is_archived ? <Pill>Archivada</Pill> : null}
                    </button>
                  ))}
                  {group.is_archived ? null : (
                    <LinkButton
                      className={styles.add}
                      onClick={() => setEditing({ type: 'new', parent: { id: group.id, name: group.name } })}
                    >
                      + Agregar categoría
                    </LinkButton>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </Panel>
      <p className={styles.note}>
        Archivar una categoría la oculta al registrar movimientos sin tocar el historial. Combinarla mueve sus
        movimientos a otra y la archiva.
      </p>
      {edited ? <CategorySheet key={edited.id} category={edited} groups={groups} onClose={() => setEditing(null)} /> : null}
      {editing?.type === 'new' ? (
        <NewCategorySheet parent={editing.parent} kind={kind} onClose={() => setEditing(null)} />
      ) : null}
    </>
  )
}
