import { useEffect, useState } from 'react'
import type { Account, CategoryGroup } from '@/shared/api/types'
import { Chip } from '@/shared/ui/atoms/Chip'
import { Icon } from '@/shared/ui/atoms/Icon'
import { Input, Select } from '@/shared/ui/atoms/Input'
import { LinkButton } from '@/shared/ui/atoms/Button'
import { EMPTY_FILTERS, KIND_FILTERS, type TransactionFilters } from '../model/filters'
import styles from './Transactions.module.css'

interface MovementsToolbarProps {
  filters: TransactionFilters
  onChange: (filters: TransactionFilters) => void
  accounts: Account[]
  categories: CategoryGroup[]
  canClear: boolean
}

const SEARCH_DELAY = 300

export function MovementsToolbar({ filters, onChange, accounts, categories, canClear }: MovementsToolbarProps) {
  const [query, setQuery] = useState(filters.q)
  // The last q seen in the filters and the last one this box sent, to tell our own debounced
  // updates apart from outside changes (back/forward, clearing the filters).
  const [seenQ, setSeenQ] = useState(filters.q)
  const [sentQ, setSentQ] = useState(filters.q)
  if (filters.q !== seenQ) {
    setSeenQ(filters.q)
    if (filters.q !== sentQ) setQuery(filters.q)
  }

  useEffect(() => {
    if (query === filters.q) return
    const timer = setTimeout(() => {
      setSentQ(query)
      onChange({ ...filters, q: query })
    }, SEARCH_DELAY)
    return () => clearTimeout(timer)
  }, [query, filters, onChange])

  const set = (patch: Partial<TransactionFilters>) => onChange({ ...filters, ...patch })

  return (
    <>
      <div className={styles.tools}>
        <label className={styles.search}>
          <Icon name="search" size={18} />
          <input
            type="search"
            placeholder="Buscar descripción, comercio o nota"
            aria-label="Buscar"
            autoComplete="off"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <Select
          className={styles.select}
          aria-label="Cuenta"
          value={filters.accountId ?? ''}
          onChange={(event) => set({ accountId: event.target.value ? Number(event.target.value) : null })}
        >
          <option value="">Todas las cuentas</option>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name}
              {account.is_archived ? ' (archivada)' : ''}
            </option>
          ))}
        </Select>
        <Select
          className={styles.select}
          aria-label="Categoría"
          value={filters.categoryId ?? ''}
          onChange={(event) => set({ categoryId: event.target.value ? Number(event.target.value) : null })}
        >
          <option value="">Todas las categorías</option>
          {categories.map((group) => (
            <optgroup key={group.id} label={group.name}>
              <option value={group.id}>
                {group.children.length ? `Todo ${group.name}` : group.name}
              </option>
              {group.children.map((child) => (
                <option key={child.id} value={child.id}>
                  {child.name}
                </option>
              ))}
            </optgroup>
          ))}
        </Select>
        <div className={styles.dates}>
          <label>
            Desde
            <Input
              type="date"
              value={filters.from ?? ''}
              max={filters.to ?? undefined}
              onChange={(event) => set({ from: event.target.value || null })}
            />
          </label>
          <label>
            Hasta
            <Input
              type="date"
              value={filters.to ?? ''}
              min={filters.from ?? undefined}
              onChange={(event) => set({ to: event.target.value || null })}
            />
          </label>
        </div>
      </div>
      <div className={styles.chips} role="group" aria-label="Tipo de movimiento">
        {KIND_FILTERS.map((option) => (
          <Chip key={option.label} selected={filters.kind === option.kind} onClick={() => set({ kind: option.kind })}>
            {option.label}
          </Chip>
        ))}
        {canClear ? (
          <LinkButton className={styles.clear} onClick={() => onChange(EMPTY_FILTERS)}>
            Limpiar filtros
          </LinkButton>
        ) : null}
      </div>
    </>
  )
}
