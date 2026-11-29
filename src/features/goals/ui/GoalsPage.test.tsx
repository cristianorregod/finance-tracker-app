import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { db } from '@/test/db'
import { SAVINGS_ID, seedGoalRecipe } from '@/test/recipes'
import { renderApp } from '@/test/render'

describe('goals', () => {
  it('shows each goal with its progress, suggestion and contribution (recetario 4.4)', async () => {
    seedGoalRecipe()
    renderApp({ route: '/metas' })
    expect(await screen.findByRole('heading', { name: '$\u00a03.500.000 ahorrados en metas' })).toBeInTheDocument()
    expect(screen.getByText('1 meta')).toBeInTheDocument()
    const card = screen.getByRole('region', { name: 'Ahorro hijo' })
    expect(within(card).getByText('35 %')).toBeInTheDocument()
    expect(within(card).getByRole('meter', { name: 'Avance de Ahorro hijo' })).toHaveAttribute('aria-valuenow', '35')
    expect(within(card).getByText('Ahorrado').nextSibling).toHaveTextContent('$ 3.500.000')
    expect(within(card).getByText('Meta').nextSibling).toHaveTextContent('$ 10.000.000')
    expect(within(card).getByText('Aporte sugerido').nextSibling).toHaveTextContent('$ 500.000 al mes')
    expect(within(card).getByText('Aportado este periodo').nextSibling).toHaveTextContent('$ 0 de $ 500.000')
    expect(within(card).getByText('Hasta dic 2027 · saldo de Ahorro hijo')).toBeInTheDocument()
  })

  it('creates a goal on a savings account (recetario 4.4)', async () => {
    seedGoalRecipe({ withGoal: false })
    const { user } = renderApp({ route: '/metas' })
    expect(await screen.findByText(/Aún no tienes metas/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '+ Nueva meta' }))
    const sheet = screen.getByRole('dialog', { name: 'Nueva meta' })
    await user.type(within(sheet).getByLabelText('Nombre'), 'Ahorro hijo')
    await user.selectOptions(within(sheet).getByLabelText('Cuenta'), String(SAVINGS_ID))
    await user.type(within(sheet).getByLabelText('Meta en COP'), '10m')
    await user.type(within(sheet).getByLabelText('Fecha'), '2027-12-31')
    await user.click(within(sheet).getByRole('button', { name: 'Crear meta' }))

    expect(await screen.findByText('Meta “Ahorro hijo” creada')).toBeInTheDocument()
    expect(db.goals).toMatchObject([{ name: 'Ahorro hijo', account_id: SAVINGS_ID, target_amount: '10000000', target_date: '2027-12-31' }])
    expect(await screen.findByRole('heading', { name: '$ 3.500.000 ahorrados en metas' })).toBeInTheDocument()
    const card = screen.getByRole('region', { name: 'Ahorro hijo' })
    expect(within(card).getByText('35 %')).toBeInTheDocument()
    expect(within(card).getByRole('meter', { name: 'Avance de Ahorro hijo' })).toHaveAttribute('aria-valuenow', '35')
    expect(within(card).getByText('Aporte sugerido').nextSibling).toHaveTextContent('$ 500.000 al mes')
    expect(within(card).getByText('Hasta dic 2027 · saldo de Ahorro hijo')).toBeInTheDocument()
  })

  it('edits a goal and archives it', async () => {
    seedGoalRecipe()
    const { user } = renderApp({ route: '/metas' })
    await user.click(await screen.findByRole('button', { name: 'Editar Ahorro hijo' }))
    const sheet = screen.getByRole('dialog', { name: 'Editar meta' })
    const target = within(sheet).getByLabelText('Meta en COP')
    expect(target).toHaveValue('10.000.000')
    await user.clear(target)
    await user.type(target, '7.000.000')
    await user.click(within(sheet).getByRole('button', { name: 'Guardar cambios' }))
    expect(await screen.findByText('Meta actualizada')).toBeInTheDocument()
    expect(await screen.findByText('50 %')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Editar Ahorro hijo' }))
    await user.click(within(screen.getByRole('dialog', { name: 'Editar meta' })).getByRole('button', { name: 'Archivar meta' }))
    expect(await screen.findByText('Meta “Ahorro hijo” archivada')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Ahorro hijo' })).not.toBeInTheDocument())
    expect(db.goals[0]?.is_archived).toBe(true)
  })

  it('is reachable from Más', async () => {
    const { user } = renderApp({ route: '/mas' })
    const menu = await screen.findByRole('navigation', { name: 'Más secciones' })
    await user.click(within(menu).getByRole('link', { name: /Metas/ }))
    expect(await screen.findByRole('heading', { name: 'Metas', level: 1 })).toBeInTheDocument()
  })
})
