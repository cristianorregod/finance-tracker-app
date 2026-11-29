import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { CreateLoanBody } from '@/shared/api/types'
import { db } from '@/test/db'
import { seedLoanRecipe } from '@/test/recipes'
import { renderApp } from '@/test/render'
import { server } from '@/test/server'

describe('loans', () => {
  it('shows installments, what is left and the month check (recetario 4.5)', async () => {
    seedLoanRecipe()
    renderApp({ route: '/creditos' })

    expect(await screen.findByRole('heading', { name: '$ 1.200.000 al mes en cuotas' })).toBeInTheDocument()
    expect(screen.getByText('1 crédito · 24 % de tu ingreso mensual promedio')).toBeInTheDocument()
    const card = screen.getByRole('region', { name: 'Crédito vehículo' })
    expect(within(card).getByRole('img', { name: '27 de 60 cuotas pagadas' })).toBeInTheDocument()
    expect(within(card).getByText('pagadas').previousSibling).toHaveTextContent('27')
    expect(within(card).getByText('faltan').previousSibling).toHaveTextContent('33')
    expect(within(card).getByText('última cuota').previousSibling).toHaveTextContent('ago 2029')
    expect(within(card).getByText('Cuota de noviembre registrada')).toBeInTheDocument()
    expect(
      within(card).getByText(
        'Próxima cuota el 5 dic · cuota 28 de 60. Por pagar aprox. $ 39.600.000. Vehículo · Banco A.',
      ),
    ).toBeInTheDocument()
  })

  it('warns when this month’s installment is missing', async () => {
    seedLoanRecipe({ registered: false })
    renderApp({ route: '/creditos' })
    expect(await screen.findByRole('note')).toHaveTextContent('Cuota de noviembre sin registrar')
  })

  it('creates a loan and adds it to upcoming payments', async () => {
    db.today = '2026-11-29'
    let body: CreateLoanBody | undefined
    server.events.on('request:start', ({ request }) => {
      if (request.method === 'POST' && request.url.endsWith('/v1/loans')) {
        void request.clone().json().then((json) => (body = json as CreateLoanBody))
      }
    })
    const { user } = renderApp({ route: '/creditos' })
    await user.click(await screen.findByRole('button', { name: '+ Nuevo crédito' }))
    const sheet = await screen.findByRole('dialog', { name: 'Nuevo crédito' })
    await user.type(within(sheet).getByLabelText('Nombre'), 'Crédito vehículo')
    await user.type(within(sheet).getByLabelText('Cuota'), '1.200.000')
    await user.type(within(sheet).getByLabelText('Número de cuotas'), '60')
    await user.type(within(sheet).getByLabelText('Primera cuota'), '2024-09-05')
    await user.selectOptions(within(sheet).getByLabelText('Categoría de las cuotas'), 'Vehículo')
    expect(within(sheet).getByRole('checkbox', { name: 'Agregar a próximos pagos' })).toBeChecked()

    await user.click(within(sheet).getByRole('button', { name: 'Crear crédito' }))
    expect(within(sheet).getByText('Para agregarlo a próximos pagos, elige la cuenta que paga.')).toBeInTheDocument()
    await user.selectOptions(within(sheet).getByLabelText('Cuenta que paga'), 'Banco A')
    await user.click(within(sheet).getByRole('button', { name: 'Crear crédito' }))

    expect(await screen.findByText('Crédito “Crédito vehículo” creado y agregado a próximos pagos')).toBeInTheDocument()
    expect(body).toMatchObject({ category_id: 81, account_id: 1, installments_total: 60, add_to_upcoming: true })
    expect(db.recurrences).toMatchObject([{ kind: 'expense', amount: '1200000', loan_id: db.loans[0]!.id, days_of_month: [5] }])
    expect(await screen.findByRole('img', { name: '27 de 60 cuotas pagadas' })).toBeInTheDocument()
  })

  it('edits a loan and archives it', async () => {
    seedLoanRecipe()
    const { user } = renderApp({ route: '/creditos' })
    await user.click(await screen.findByRole('button', { name: 'Editar Crédito vehículo' }))
    const sheet = screen.getByRole('dialog', { name: 'Editar crédito' })
    expect(within(sheet).queryByRole('checkbox', { name: 'Agregar a próximos pagos' })).not.toBeInTheDocument()
    const amount = within(sheet).getByLabelText('Cuota')
    await user.clear(amount)
    await user.type(amount, '1.250.000')
    await user.click(within(sheet).getByRole('button', { name: 'Guardar cambios' }))
    expect(await screen.findByText('Crédito actualizado')).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: '$ 1.250.000 al mes en cuotas' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Editar Crédito vehículo' }))
    await user.click(within(screen.getByRole('dialog', { name: 'Editar crédito' })).getByRole('button', { name: 'Archivar crédito' }))
    expect(await screen.findByText('Crédito “Crédito vehículo” archivado')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Crédito vehículo' })).not.toBeInTheDocument())
  })

  it('shows the API’s conflict when another loan uses the category', async () => {
    seedLoanRecipe()
    const { user } = renderApp({ route: '/creditos' })
    await user.click(await screen.findByRole('button', { name: '+ Nuevo crédito' }))
    const sheet = await screen.findByRole('dialog', { name: 'Nuevo crédito' })
    await user.type(within(sheet).getByLabelText('Nombre'), 'Otro crédito')
    await user.type(within(sheet).getByLabelText('Cuota'), '300000')
    await user.type(within(sheet).getByLabelText('Número de cuotas'), '12')
    await user.type(within(sheet).getByLabelText('Primera cuota'), '2026-12-05')
    await user.selectOptions(within(sheet).getByLabelText('Categoría de las cuotas'), 'Vehículo')
    await user.click(within(sheet).getByRole('checkbox', { name: 'Agregar a próximos pagos' }))
    await user.click(within(sheet).getByRole('button', { name: 'Crear crédito' }))
    expect(await within(sheet).findByText('Otro crédito activo ya usa esa categoría.')).toBeInTheDocument()
  })

  it('is reachable from Más', async () => {
    const { user } = renderApp({ route: '/mas' })
    const menu = await screen.findByRole('navigation', { name: 'Más secciones' })
    await user.click(within(menu).getByRole('link', { name: /Créditos/ }))
    expect(await screen.findByRole('heading', { name: 'Créditos', level: 1 })).toBeInTheDocument()
  })
})
