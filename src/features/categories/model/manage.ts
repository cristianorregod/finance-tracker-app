import type { CategoryGroup, CategoryKind } from '@/shared/api/types'

export const MAX_CATEGORY_NAME = 60

export const KIND_TABS: { value: CategoryKind; label: string }[] = [
  { value: 'expense', label: 'Gastos' },
  { value: 'income', label: 'Ingresos' },
]

export function validateCategoryName(name: string): string | null {
  const trimmed = name.trim()
  if (!trimmed) return 'Escribe un nombre.'
  if (trimmed.length > MAX_CATEGORY_NAME) return `Máximo ${MAX_CATEGORY_NAME} caracteres.`
  return null
}

export interface ManagedCategory {
  id: number
  name: string
  kind: CategoryKind
  isGroup: boolean
  hasChildren: boolean
  isArchived: boolean
  parentId: number | null
  color: string | null
}

export function findManaged(groups: CategoryGroup[], id: number): ManagedCategory | undefined {
  for (const group of groups) {
    if (group.id === id) {
      return {
        id,
        name: group.name,
        kind: group.kind,
        isGroup: true,
        hasChildren: group.children.length > 0,
        isArchived: group.is_archived,
        parentId: null,
        color: group.color,
      }
    }
    const child = group.children.find((c) => c.id === id)
    if (child) {
      return {
        id,
        name: child.name,
        kind: child.kind,
        isGroup: false,
        hasChildren: false,
        isArchived: child.is_archived,
        parentId: group.id,
        color: child.color,
      }
    }
  }
  return undefined
}

export interface MergeTarget {
  id: number
  label: string
}

/**
 * Where a category can be merged, following the API's rules: same kind, not archived, not
 * itself; a group with categories only into another group, and never into its own children.
 */
export function mergeTargets(groups: CategoryGroup[], source: ManagedCategory): MergeTarget[] {
  const targets: MergeTarget[] = []
  for (const group of groups) {
    if (group.kind !== source.kind || group.is_archived) continue
    if (group.id !== source.id) targets.push({ id: group.id, label: group.name })
    if (source.hasChildren || group.id === source.id) continue
    for (const child of group.children) {
      if (!child.is_archived && child.id !== source.id) targets.push({ id: child.id, label: `${group.name} › ${child.name}` })
    }
  }
  return targets
}
