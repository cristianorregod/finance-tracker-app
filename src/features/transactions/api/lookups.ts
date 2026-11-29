import { useMemo } from 'react'
import { useAccounts } from '@/features/accounts/api/queries'
import { useCategories } from '@/features/categories/api/queries'
import { buildCategoryIndex } from '@/features/categories/model/categories'
import type { Lookups } from '../model/present'

/** Account and category lookups to describe movements (archived ones included). */
export function useLookups(): { lookups: Lookups; ready: boolean } {
  const accounts = useAccounts(true)
  const categories = useCategories()
  const lookups = useMemo<Lookups>(
    () => ({
      accounts: new Map((accounts.data ?? []).map((account) => [account.id, account])),
      categories: buildCategoryIndex(categories.data ?? []),
    }),
    [accounts.data, categories.data],
  )
  return { lookups, ready: accounts.isSuccess && categories.isSuccess }
}
