import { act, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { CreateRecurrenceBody, Recurrence } from '@/shared/api/types'
import { dismissToast } from '@/shared/ui/molecules/toast-store'
import { db } from '@/test/db'
import { seedLoanRecipe } from '@/test/recipes'
import { renderApp } from '@/test/render'
import { server } from '@/test/server'

const rent: Recurrence = {
  id: 91,
  name: 'Arriendo',
  kind: 'expense',
  amount: '2000000',
  currency: 'COP',
  is_estimate: false,
  account_id: 1,
  to_account_id: null,
  category_id: 21,
  description: null,
  payee: null,
  frequency: 'monthly',
  anchor_on: '2026-12-01',
  ends_on: null,
  days_of_month: [1],
  loan_id: null,
  is_active: true,
  next_due_on: '2026-12-01',
}

describe('recurrence templates', () => {
  it('lists the templates with their schedule (a loan added to upcoming payments)', async () => {
    seedLoanRecipe()
    db.recurrences = [
      {
        id: 92,
        name: 'Crédito vehículo',
        kind: 'expense',
        amount: '1200000',
        currency: 'COP',
        is_estimate: false,
        account_id: 1,
        to_account_id: null,
        category_id: 81,
        description: null,
        payee: null,
        frequency: 'monthly',
        anchor_on: '2024-09-05',
        ends_on: '2029-08-05',
        days_of_month: [5],
        loan_id: 70,
        is_active: true,
        next_due_on: '2026-12-05',
      },
    ]
    renderApp({ route: '/recurrentes' })
    expect(await screen.findByText('Crédito vehículo')).toBeInTheDocument()
    expect(screen.getByText('Mensual · día 5 · Banco A · Próximo: 5 dic')).toBeInTheDocument()
    expect(screen.getByText('$ 1.200.000')).toBeInTheDocument()
  })

  it('creates the fortnightly salary (recetario 4.6)', async () => {
    let body: CreateRecurrenceBody | undefined
    server.events.on('request:start', ({ request }) => {
      if (request.method === 'POST' && request.url.endsWith('/v1/recurrences')) {
        void request.clone().json().then((json) => (body = json as CreateRecurrenceBody))
      }
    })
    const { user } = renderApp({ route: '/recurrentes' })
    await user.click(await screen.findByRole('button', { name: '+ Nueva plantilla' }))
    const sheet = await screen.findByRole('dialog', { name: 'Nueva plantilla' })
    await user.click(within(sheet).getByRole('button', { name: 'Ingreso' }))
    await user.type(within(sheet).getByLabelText('Nombre'), 'Salario')
    await user.type(within(sheet).getByLabelText('Monto en COP'), '2.500.000')
    await user.selectOptions(within(sheet).getByLabelText('Cuenta'), 'Banco A')
    await user.selectOptions(within(sheet).getByLabelText('Categoría'), 'Salario')
    await user.selectOptions(within(sheet).getByLabelText('Frecuencia'), 'semimonthly')
    const anchor = within(sheet).getByLabelText('Primera fecha')
    await user.clear(anchor)
    await user.type(anchor, '2026-12-15')
    await user.type(within(sheet).getByLabelText('Primer día'), '15')
    await user.type(within(sheet).getByLabelText(/Segundo día/), '31')
    await user.click(within(sheet).getByRole('button', { name: 'Crear plantilla' }))

    expect(await screen.findByText('Plantilla “Salario” creada')).toBeInTheDocument()
    expect(body).toMatchObject({
      kind: 'income',
      amount: '2500000',
      account_id: 1,
      category_id: 11,
      frequency: 'semimonthly',
      anchor_on: '2026-12-15',
      days_of_month: [15, 31],
    })
    expect(await screen.findByText('Quincenal · días 15 y último · Banco A · Próximo: 15 dic')).toBeInTheDocument()
  })

  it('pauses a template', async () => {
    db.recurrences = [{ ...rent }]
    const { user } = renderApp({ route: '/recurrentes' })
    await user.click(await screen.findByRole('button', { name: /Arriendo/ }))
    const sheet = screen.getByRole('dialog', { name: 'Editar plantilla' })
    expect(within(sheet).getByLabelText('Día del mes', { exact: false })).toHaveValue('1')
    await user.click(within(sheet).getByRole('checkbox', { name: /Activa/ }))
    await user.click(within(sheet).getByRole('button', { name: 'Guardar cambios' }))
    expect(await screen.findByText('Plantilla actualizada')).toBeInTheDocument()
    expect(db.recurrences[0]?.is_active).toBe(false)
    expect(await screen.findByText('Mensual · día 1 · Banco A · Pausada')).toBeInTheDocument()
  })

  it('deletes a template after the undo toast, and can undo it', async () => {
    db.recurrences = [{ ...rent }]
    const { user } = renderApp({ route: '/recurrentes' })
    await user.click(await screen.findByRole('button', { name: /Arriendo/ }))
    await user.click(screen.getByRole('button', { name: 'Eliminar plantilla' }))
    expect(screen.getByText('Plantilla “Arriendo” eliminada')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('button', { name: /Arriendo/ })).not.toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: 'Deshacer' }))
    expect(await screen.findByRole('button', { name: /Arriendo/ })).toBeInTheDocument()
    expect(db.recurrences).toHaveLength(1)

    await user.click(screen.getByRole('button', { name: /Arriendo/ }))
    await user.click(screen.getByRole('button', { name: 'Eliminar plantilla' }))
    act(() => dismissToast())
    await waitFor(() => expect(db.recurrences).toHaveLength(0))
    expect(await screen.findByText(/Aún no tienes plantillas/)).toBeInTheDocument()
  })

  it('is reachable from Próximos pagos', async () => {
    const { user } = renderApp({ route: '/proximos' })
    await user.click(await screen.findByRole('link', { name: 'Plantillas' }))
    expect(await screen.findByRole('heading', { name: 'Pagos recurrentes', level: 1 })).toBeInTheDocument()
  })
})
