import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { ReplaceFundCategoriesBody } from '@/shared/api/types'
import { db } from '@/test/db'
import { makeAccount } from '@/test/fixtures'
import { FUND_ID, seedFundRecipe } from '@/test/recipes'
import { renderApp } from '@/test/render'
import { server } from '@/test/server'

function sectionTitled(name: string): HTMLElement {
  const section = screen.getByRole('heading', { name }).closest('section')
  if (!section) throw new Error(`No section titled ${name}`)
  return section
}

describe('funds and card statements', () => {
  it('shows what a fund has available and owes to each card (recetario 4.2)', async () => {
    seedFundRecipe()
    renderApp({ route: '/cuentas' })

    await screen.findByRole('heading', { name: /^Patrimonio/ })
    const funds = sectionTitled('Fondos')
    expect((await within(funds).findByText('$ 250.000')).parentElement).toHaveTextContent('Disponible $ 250.000')
    expect(within(funds).getByText('$ 750.000').parentElement).toHaveTextContent('Por pagar a tarjetas $ 750.000')
    expect(within(funds).getByText('$ 550.000')).toBeInTheDocument()
    expect(within(funds).getByText('Extracto del 20 nov')).toBeInTheDocument()

    const cards = sectionTitled('Tarjetas de crédito')
    expect(within(cards).getByText('Próximo pago $ 550.000 · 5 dic')).toBeInTheDocument()
    expect(within(cards).getByText('(estimado)')).toBeInTheDocument()
    expect(within(cards).getByText('Ciclo en curso $ 200.000 desde el corte del 20 nov')).toBeInTheDocument()
  })

  it('warns when a fund paid the cards more than it spent', async () => {
    seedFundRecipe()
    Object.assign(db.funds[0]!, { payable: '-50000', overpaid: true, cards: [] })
    renderApp({ route: '/cuentas' })
    expect(await screen.findByRole('note')).toHaveTextContent('El fondo pagó $ 50.000 de más a las tarjetas')
  })

  it('pays a card statement from the fund with the fund’s share', async () => {
    seedFundRecipe()
    const { user } = renderApp({ route: '/cuentas' })
    await user.click(await screen.findByRole('button', { name: 'Pagar Tarjeta Visa desde Fondo de mercado' }))

    const sheet = await screen.findByRole('dialog', { name: 'Nuevo movimiento' })
    expect(await within(sheet).findByRole('textbox', { name: 'Monto' })).toHaveValue('550.000')
    expect(within(sheet).getByLabelText('Desde')).toHaveValue(String(FUND_ID))
    expect(within(sheet).getByLabelText('Hacia')).toHaveValue('4')
  })

  it('shows a card’s estimated statement in its detail', async () => {
    renderApp({ route: '/cuentas/4' })
    expect(await screen.findByText('Próximo pago (estimado)')).toBeInTheDocument()
    expect(screen.getByText('Próximo pago (estimado)').nextSibling).toHaveTextContent('$ 1.610.000 · 5 dic')
    expect(screen.getByText('Saldo al corte del 20 nov').nextSibling).toHaveTextContent('−$ 1.610.000')
    expect(screen.getByText('Ciclo en curso').nextSibling).toHaveTextContent('$ 240.000')
  })

  it('links a fund to the categories it covers', async () => {
    db.accounts.push(makeAccount({ id: FUND_ID, name: 'Fondo de mercado', type: 'fund', balance: '400000', balance_base: '400000' }))
    let body: ReplaceFundCategoriesBody | undefined
    server.events.on('request:start', ({ request }) => {
      if (request.method === 'PUT' && request.url.endsWith('/fund-categories')) {
        void request.clone().json().then((json) => (body = json as ReplaceFundCategoriesBody))
      }
    })
    const { user } = renderApp({ route: `/cuentas/${FUND_ID}` })

    const panel = (await screen.findByRole('heading', { name: 'Categorías que cubre' })).closest('section')!
    expect(await within(panel).findByText(/Aún no cubre categorías/)).toBeInTheDocument()
    await user.click(within(panel).getByRole('button', { name: 'Editar categorías' }))

    const sheet = screen.getByRole('dialog', { name: 'Categorías que cubre' })
    await user.click(within(sheet).getByRole('checkbox', { name: 'Mercado' }))
    expect(within(sheet).getByRole('checkbox', { name: /Todo el grupo Alimentación/ })).toBeDisabled()
    await user.click(within(sheet).getByRole('button', { name: 'Guardar categorías' }))

    expect(await screen.findByText('Categorías del fondo guardadas')).toBeInTheDocument()
    expect(body).toEqual({ category_ids: [31], starts_on: null })
    expect(await within(panel).findByText('Mercado · desde el 1 nov')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('explains that another fund already covers a category', async () => {
    seedFundRecipe()
    db.accounts.push(makeAccount({ id: 6, name: 'Fondo Viaje', type: 'fund', balance: '0', balance_base: '0' }))
    const { user } = renderApp({ route: '/cuentas/6' })
    await user.click(await screen.findByRole('button', { name: 'Editar categorías' }))
    const sheet = screen.getByRole('dialog', { name: 'Categorías que cubre' })
    await user.click(within(sheet).getByRole('checkbox', { name: 'Mercado' }))
    await user.click(within(sheet).getByRole('button', { name: 'Guardar categorías' }))
    expect(await within(sheet).findByText('Esa categoría ya la cubre otro fondo.')).toBeInTheDocument()
  })
})
