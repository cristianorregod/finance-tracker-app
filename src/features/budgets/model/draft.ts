import type { BudgetLineBody, BudgetLineStatus, CategoryGroup, LineBehavior } from '@/shared/api/types'
import { BASE_CURRENCY, formatAmountInput, parseAmount, toDecimalString, toMinor } from '@/shared/lib/money'

/** One line while "Editar montos" is open. An empty or zero amount removes the line. */
export interface LineDraft {
  categoryId: number
  amount: string
  behavior: LineBehavior
  rollover: boolean
}

export function draftFromLines(lines: Pick<BudgetLineStatus, 'category_id' | 'amount' | 'behavior' | 'rollover'>[]): LineDraft[] {
  return lines.map((line) => ({
    categoryId: line.category_id,
    amount: formatAmountInput(toMinor(line.amount, BASE_CURRENCY), BASE_CURRENCY),
    behavior: line.behavior,
    rollover: line.rollover,
  }))
}

const amountOf = (row: LineDraft) => (row.amount.trim() ? parseAmount(row.amount, BASE_CURRENCY) : 0n)

/** Rows that stay after saving: those with an amount above zero. */
const keptRows = (draft: LineDraft[]) => draft.filter((row) => (amountOf(row) ?? 0n) > 0n)

interface Family {
  groupId: number
  groupName: string
}

function families(groups: CategoryGroup[]): Map<number, Family> {
  const map = new Map<number, Family>()
  for (const group of groups) {
    map.set(group.id, { groupId: group.id, groupName: group.name })
    for (const child of group.children) map.set(child.id, { groupId: group.id, groupName: group.name })
  }
  return map
}

export interface LineChoice {
  id: number
  label: string
  /** Why it cannot get a line now (already has one, or the group/category rule). */
  disabledReason: string | null
}

export interface LineChoiceGroup {
  id: number
  name: string
  options: LineChoice[]
}

/**
 * The expense categories a new line can be added for, by group. A group has either one line
 * for the whole group or lines for its categories, never both, so the options that would
 * break that rule are disabled with the reason.
 */
export function lineChoices(groups: CategoryGroup[], draft: LineDraft[]): LineChoiceGroup[] {
  const used = new Set(draft.map((row) => row.categoryId))
  return groups
    .filter((group) => group.kind === 'expense' && !group.is_archived)
    .map((group) => {
      const children = group.children.filter((child) => !child.is_archived)
      const childLined = group.children.some((child) => used.has(child.id))
      const groupLined = used.has(group.id)
      const groupOption: LineChoice = {
        id: group.id,
        label: children.length ? `Todo el grupo ${group.name}` : group.name,
        disabledReason: groupLined ? 'Ya tiene línea' : childLined ? 'Ya tiene líneas por categoría' : null,
      }
      const childOptions = children.map<LineChoice>((child) => ({
        id: child.id,
        label: child.name,
        disabledReason: used.has(child.id) ? 'Ya tiene línea' : groupLined ? 'Su grupo ya tiene una línea' : null,
      }))
      return { id: group.id, name: group.name, options: [groupOption, ...childOptions] }
    })
}

/** The first group that would end up with both a group line and category lines, if any. */
export function exclusivityConflict(draft: LineDraft[], groups: CategoryGroup[]): string | null {
  const family = families(groups)
  const kept = keptRows(draft)
  const groupLines = new Set(kept.filter((row) => family.get(row.categoryId)?.groupId === row.categoryId).map((row) => row.categoryId))
  for (const row of kept) {
    const info = family.get(row.categoryId)
    if (info && info.groupId !== row.categoryId && groupLines.has(info.groupId)) {
      return `${info.groupName}: usa una línea para todo el grupo o líneas por categoría, no ambas.`
    }
  }
  return null
}

export interface DraftErrors {
  /** Per row, by category id. */
  rows: Record<number, string>
  form: string | null
}

export function validateDraft(draft: LineDraft[], groups: CategoryGroup[]): DraftErrors {
  const rows: Record<number, string> = {}
  for (const row of draft) {
    if (amountOf(row) === null) rows[row.categoryId] = 'Escribe un monto válido.'
  }
  return { rows, form: exclusivityConflict(draft, groups) }
}

export function hasErrors(errors: DraftErrors): boolean {
  return errors.form !== null || Object.keys(errors.rows).length > 0
}

/** The body of "Guardar montos": every line with an amount above zero. */
export function toLinesBody(draft: LineDraft[]): BudgetLineBody[] {
  return keptRows(draft).map((row) => ({
    category_id: row.categoryId,
    amount: toDecimalString(amountOf(row) ?? 0n, BASE_CURRENCY),
    behavior: row.behavior,
    rollover: row.rollover,
  }))
}

/** A new row for a category picked in "Agregar línea": variable, without rollover. */
export function newRow(categoryId: number): LineDraft {
  return { categoryId, amount: '', behavior: 'variable', rollover: false }
}

export interface DraftRowView {
  row: LineDraft
  label: string
}

export interface DraftGroup {
  id: number
  name: string
  color: string
  rows: DraftRowView[]
}

interface CategoryLookup {
  get(id: number): { name: string; groupId: number; groupName: string; color: string; isGroup: boolean } | undefined
}

/** The rows of "Editar montos" by category group, in the category tree's order. */
export function draftGroups(draft: LineDraft[], index: CategoryLookup, groupOrder: number[]): DraftGroup[] {
  const byGroup = new Map<number, DraftGroup>()
  for (const row of draft) {
    const info = index.get(row.categoryId)
    const id = info?.groupId ?? row.categoryId
    const group = byGroup.get(id) ?? { id, name: info?.groupName ?? '', color: info?.color ?? 'var(--mute)', rows: [] }
    group.rows.push({ row, label: info?.isGroup ? 'Todo el grupo' : (info?.name ?? '') })
    byGroup.set(id, group)
  }
  const position = (id: number) => {
    const at = groupOrder.indexOf(id)
    return at === -1 ? Number.MAX_SAFE_INTEGER : at
  }
  for (const group of byGroup.values()) {
    group.rows.sort((a, b) => (a.label === 'Todo el grupo' ? -1 : b.label === 'Todo el grupo' ? 1 : 0))
  }
  return [...byGroup.values()].sort((a, b) => position(a.id) - position(b.id))
}
