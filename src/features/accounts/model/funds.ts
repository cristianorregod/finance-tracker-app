import type { CategoryGroup, FundCard, FundReportItem } from '@/shared/api/types'
import { formatDayMonth } from '@/shared/lib/dates'
import { BASE_CURRENCY, formatMoney, type Minor, toMinor } from '@/shared/lib/money'

const m = (value: string): Minor => toMinor(value, BASE_CURRENCY)
const signed = (value: Minor) => `${value < 0n ? '−' : ''}${formatMoney(value)}`

export interface FundFigures {
  available: Minor
  payable: Minor
  /** The fund paid the cards more than its linked spending (payable below zero). */
  overpaid: boolean
}

/** Available and payable of a fund with links; null for a fund that only shows its balance. */
export function fundFigures(item: FundReportItem): FundFigures | null {
  if (!item.has_links || item.available === null || item.payable === null) return null
  return { available: m(item.available), payable: m(item.payable), overpaid: item.overpaid }
}

/** What the fund owes the cards is worth showing unless it is exactly zero (an overpaid fund always shows it). */
export function showsPayable(figures: FundFigures): boolean {
  return figures.overpaid || figures.payable !== 0n
}

/** "El fondo pagó $ 50.000 de más a las tarjetas: esa plata ya no está disponible." */
export function overpaidText(figures: FundFigures): string | null {
  if (!figures.overpaid) return null
  return `El fondo pagó ${formatMoney(figures.payable)} de más a las tarjetas: revisa si un pago incluyó compras de otras categorías.`
}

export interface StatementPayable {
  card: FundCard
  amount: Minor
  /** "Extracto del 20 nov" (or "Sin corte" for a card without a statement day). */
  label: string
}

/** What to transfer from the fund to each card when paying its last statement. */
export function statementPayables(item: FundReportItem): StatementPayable[] {
  return item.cards
    .map((card) => ({
      card,
      amount: m(card.statement_payable),
      label: card.statement_on ? `Extracto del ${formatDayMonth(card.statement_on)}` : 'Sin corte',
    }))
    .filter((row) => row.amount !== 0n)
}

/** "Tarjeta Visa · por pagar del extracto $ 550.000" */
export function statementPayableText(row: StatementPayable): string {
  return `${row.card.name} · por pagar del extracto ${signed(row.amount)}`
}

/** "Mercado, Restaurantes" for the open links of a fund. */
export function coveredNames(item: Pick<FundReportItem, 'categories'>): string {
  return item.categories
    .filter((link) => link.ends_on === null)
    .map((link) => link.name)
    .join(', ')
}

export interface LinkChoice {
  id: number
  label: string
  disabledReason: string | null
}

export interface LinkChoiceGroup {
  id: number
  name: string
  options: LinkChoice[]
}

/**
 * The expense categories a fund can cover, by group. A fund covers a group or some of its
 * categories, not both, so the options that would mix them are disabled.
 */
export function linkChoices(groups: CategoryGroup[], selected: ReadonlySet<number>): LinkChoiceGroup[] {
  return groups
    .filter((group) => group.kind === 'expense' && !group.is_archived)
    .map((group) => {
      const children = group.children.filter((child) => !child.is_archived)
      const childSelected = children.some((child) => selected.has(child.id))
      const groupSelected = selected.has(group.id)
      return {
        id: group.id,
        name: group.name,
        options: [
          {
            id: group.id,
            label: children.length ? `Todo el grupo ${group.name}` : group.name,
            disabledReason: childSelected && !groupSelected ? 'Ya cubre categorías del grupo' : null,
          },
          ...children.map((child) => ({
            id: child.id,
            label: child.name,
            disabledReason: groupSelected && !selected.has(child.id) ? 'Ya cubre todo el grupo' : null,
          })),
        ],
      }
    })
}
