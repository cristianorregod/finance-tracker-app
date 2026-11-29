import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { dismissToast } from '@/shared/ui/molecules/toast-store'
import { apiUrl } from '@/test/api'
import { db } from '@/test/db'
import { makeTransaction } from '@/test/fixtures'
import { renderApp } from '@/test/render'
import { server } from '@/test/server'

/** Record the query string of every list request. */
function recordListQueries(): URLSearchParams[] {
  const seen: URLSearchParams[] = []
  server.events.on('request:start', ({ request }) => {
    const url = new URL(request.url)
    if (request.method === 'GET' && url.pathname === '/v1/transactions') seen.push(url.searchParams)
  })
  return seen
}

function rowsOf(container: HTMLElement): string[] {
  return within(container)
    .getAllByRole('button')
    .filter((button) => button.className.includes('row'))
    .map((button) => button.textContent ?? '')
}

describe('movements list', () => {
  it('groups movements by day, merges split purchases and shows day spending', async () => {
    renderApp({ route: '/movimientos' })
    expect(await screen.findByText('Café')).toBeInTheDocument()

    expect(screen.getByText('sáb 28 nov')).toBeInTheDocument()
    const dayHeader = screen.getByText('dom 22 nov')
    expect(dayHeader.nextSibling).toHaveTextContent('−$ 228.000')
    const day22 = dayHeader.closest('div')!.parentElement!
    expect(within(day22).getByText('Compra dividida · Mercado + Cuidado personal')).toBeInTheDocument()
    expect(rowsOf(day22)).toHaveLength(1)

    expect(screen.getByText('Banco A → Billetera USD')).toBeInTheDocument()
    expect(screen.getByText('US$ 500,00')).toBeInTheDocument()
    expect(screen.getByText('≈ $ 52.611')).toBeInTheDocument()
    expect(screen.getByText('+$ 80.000')).toHaveClass('pos')
    expect(screen.getByText('8 movimientos')).toBeInTheDocument()
  })

  it('sends search, account, category, kind and date filters to the API and the URL', async () => {
    const seen = recordListQueries()
    const { user, router } = renderApp({ route: '/movimientos' })
    await screen.findByText('Café')

    await user.type(screen.getByRole('searchbox', { name: 'Buscar' }), 'super')
    await waitFor(() => expect(seen.at(-1)?.get('q')).toBe('super'))
    expect(await screen.findByText('Supermercado')).toBeInTheDocument()
    expect(screen.queryByText('Café')).not.toBeInTheDocument()

    await user.selectOptions(screen.getByRole('combobox', { name: 'Cuenta' }), '4')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Categoría' }), '30')
    await user.click(screen.getByRole('button', { name: 'Gastos' }))
    await user.type(screen.getByLabelText('Desde'), '2026-11-01')
    await user.type(screen.getByLabelText('Hasta'), '2026-11-30')

    await waitFor(() => {
      const last = seen.at(-1)!
      expect(Object.fromEntries(last)).toMatchObject({
        q: 'super',
        account_id: '4',
        category_id: '30',
        kind: 'expense',
        from: '2026-11-01',
        to: '2026-11-30',
      })
    })
    expect(router.state.location.search).toBe(
      '?q=super&cuenta=4&categoria=30&tipo=gasto&desde=2026-11-01&hasta=2026-11-30',
    )

    await user.click(screen.getByRole('button', { name: 'Limpiar filtros' }))
    expect(router.state.location.search).toBe('')
    expect(await screen.findByText('Café')).toBeInTheDocument()
  })

  it('loads more pages with the cursor', async () => {
    db.transactions = Array.from({ length: 60 }, (_, i) =>
      makeTransaction({
        id: 1000 + i,
        kind: 'expense',
        date: '2026-10-15',
        description: `Gasto ${i + 1}`,
        categoryId: 32,
        entries: [{ account_id: 1, currency: 'COP', amount: '-1000', amount_base: '-1000' }],
      }),
    )
    const { user } = renderApp({ route: '/movimientos' })
    expect(await screen.findByText('50 movimientos cargados')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cargar más' }))
    expect(await screen.findByText('60 movimientos')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cargar más' })).not.toBeInTheDocument()
  })

  it('opens the detail sheet with the ledger entries of a split purchase', async () => {
    const { user, router } = renderApp({ route: '/movimientos' })
    await user.click(await screen.findByText('Compra dividida · Mercado + Cuidado personal'))

    const sheet = await screen.findByRole('dialog', { name: 'Movimiento' })
    expect(router.state.location.search).toBe('?tx=7')
    expect(await within(sheet).findByText('Gasto · compra dividida')).toBeInTheDocument()
    expect(await within(sheet).findByText('Cuidado personal')).toBeInTheDocument()
    expect(within(sheet).getByText('Efecto en las cuentas')).toBeInTheDocument()
    expect(within(sheet).getByText('−$ 228.000', { selector: 'span' })).toBeInTheDocument()
    expect(within(sheet).getByRole('button', { name: 'Eliminar compra' })).toBeInTheDocument()

    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await waitFor(() => expect(router.state.location.search).toBe(''))
  })

  it('shows the implied rate of a cross-currency transfer', async () => {
    const { user } = renderApp({ route: '/movimientos?tx=6' })
    const sheet = await screen.findByRole('dialog', { name: 'Movimiento' })
    expect(await within(sheet).findByText('Tasa implícita: $ 4.050 por dólar.')).toBeInTheDocument()
    expect(within(sheet).getByText('+US$ 500,00')).toBeInTheDocument()
    await user.click(within(sheet).getByRole('button', { name: 'Cerrar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('deletes only after the undo toast expires, and undo cancels it', async () => {
    const deletes: string[] = []
    server.events.on('request:start', ({ request }) => {
      if (request.method === 'DELETE') deletes.push(new URL(request.url).pathname + new URL(request.url).search)
    })
    const { user } = renderApp({ route: '/movimientos' })

    // Undo: the movement comes back and the API is never called.
    await user.click(await screen.findByText('Café'))
    await user.click(await screen.findByRole('button', { name: 'Eliminar' }))
    expect(screen.queryByText('Café')).not.toBeInTheDocument()
    expect(screen.getByText('Movimiento eliminado')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Deshacer' }))
    expect(screen.getByText('Café')).toBeInTheDocument()
    expect(deletes).toEqual([])

    // Expiry: DELETE runs (for the whole group of a split purchase).
    await user.click(screen.getByText('Compra dividida · Mercado + Cuidado personal'))
    await user.click(await screen.findByRole('button', { name: 'Eliminar compra' }))
    expect(screen.queryByText('Compra dividida · Mercado + Cuidado personal')).not.toBeInTheDocument()
    dismissToast()
    await waitFor(() => expect(deletes).toEqual(['/v1/transactions/7?delete_group=true']))
    await waitFor(() => expect(db.transactions.some((t) => t.group_id === 'g-1')).toBe(false))
    expect(screen.queryByText('Compra dividida · Mercado + Cuidado personal')).not.toBeInTheDocument()
  })

  it('brings the movement back when the delete fails', async () => {
    server.use(
      http.delete(apiUrl('/v1/transactions/:id'), () =>
        HttpResponse.json({ error: { code: 'internal_error', message: 'boom' } }, { status: 500 }),
      ),
    )
    const { user } = renderApp({ route: '/movimientos' })
    await user.click(await screen.findByText('Café'))
    await user.click(await screen.findByRole('button', { name: 'Eliminar' }))
    dismissToast()
    expect(await screen.findByText(/No se pudo eliminar/)).toBeInTheDocument()
    expect(await screen.findByText('Café')).toBeInTheDocument()
  })
})
