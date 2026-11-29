import type { CategoryGroup, CategoryKind } from '@/shared/api/types'
import { normalizeText } from '@/shared/lib/text'

/**
 * Metro-line colour of each default group (the API stores no colours for them), keyed by
 * normalized name. Groups the user creates get a colour from the palette, or their own.
 */
const DEFAULT_GROUP_COLORS: Record<string, string> = {
  ingresos: '#00a05a',
  vivienda: '#0a5cff',
  alimentacion: '#ffb400',
  transporte: '#e6261f',
  salud: '#00a3e0',
  educacion: '#8e44ad',
  'familia e hijos': '#ff6a13',
  personal: '#d6006f',
  entretenimiento: '#9c6b30',
  'regalos y donaciones': '#e86aa6',
  creditos: 'var(--ink)',
  'costos financieros': '#7b818a',
  impuestos: '#4b5563',
  'otros gastos': '#a3a8b0',
}

export const GROUP_PALETTE = [
  '#0a5cff',
  '#ffb400',
  '#e6261f',
  '#00a05a',
  '#00a3e0',
  '#8e44ad',
  '#ff6a13',
  '#d6006f',
  '#9c6b30',
  '#e86aa6',
  '#7b818a',
  '#4b5563',
] as const

export function groupColor(group: Pick<CategoryGroup, 'id' | 'name' | 'color'>): string {
  return (
    group.color ??
    DEFAULT_GROUP_COLORS[normalizeText(group.name)] ??
    GROUP_PALETTE[group.id % GROUP_PALETTE.length] ??
    GROUP_PALETTE[0]
  )
}

export interface CategoryInfo {
  id: number
  name: string
  kind: CategoryKind
  groupId: number
  groupName: string
  /** Line colour: the group's (children share their group's line). */
  color: string
  isGroup: boolean
  hasChildren: boolean
  isArchived: boolean
}

export type CategoryIndex = Map<number, CategoryInfo>

export function buildCategoryIndex(groups: CategoryGroup[]): CategoryIndex {
  const index: CategoryIndex = new Map()
  for (const group of groups) {
    const color = groupColor(group)
    index.set(group.id, {
      id: group.id,
      name: group.name,
      kind: group.kind,
      groupId: group.id,
      groupName: group.name,
      color,
      isGroup: true,
      hasChildren: group.children.length > 0,
      isArchived: group.is_archived,
    })
    for (const child of group.children) {
      index.set(child.id, {
        id: child.id,
        name: child.name,
        kind: child.kind,
        groupId: group.id,
        groupName: group.name,
        color: child.color ?? color,
        isGroup: false,
        hasChildren: false,
        isArchived: child.is_archived || group.is_archived,
      })
    }
  }
  return index
}

export interface CategoryOptionGroup {
  id: number
  name: string
  color: string
  options: CategoryInfo[]
}

/**
 * Categories a movement of `kind` can use, by group: every active category, plus groups
 * without categories (such as "Impuestos"), which are used directly.
 */
export function selectableCategories(groups: CategoryGroup[], kind: CategoryKind): CategoryOptionGroup[] {
  const index = buildCategoryIndex(groups)
  return groups
    .filter((group) => group.kind === kind && !group.is_archived)
    .map((group) => {
      const children = group.children.filter((child) => !child.is_archived)
      const options = (group.children.length ? children : [group]).flatMap((category) => {
        const info = index.get(category.id)
        return info ? [info] : []
      })
      return { id: group.id, name: group.name, color: groupColor(group), options }
    })
    .filter((group) => group.options.length > 0)
}

/** "Restaurantes · Alimentación" (just the name for a childless group). */
export function categoryLabel(info: CategoryInfo): string {
  return info.isGroup ? info.name : `${info.name} · ${info.groupName}`
}

/** Find a category of `kind` by name, ignoring case and accents (leaves first). */
export function findCategoryByName(
  groups: CategoryGroup[],
  name: string,
  kind?: CategoryKind,
): CategoryInfo | undefined {
  const target = normalizeText(name)
  const candidates = selectableCategories(groups, kind ?? 'expense')
    .concat(kind ? [] : selectableCategories(groups, 'income'))
    .flatMap((group) => group.options)
  return candidates.find((category) => normalizeText(category.name) === target)
}
