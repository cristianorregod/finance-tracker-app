import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { db } from '@/test/db'
import { makeCategoryTree } from '@/test/fixtures'
import { renderApp } from '@/test/render'
import { findManaged, mergeTargets } from '../model/manage'

describe('category management model', () => {
  const tree = makeCategoryTree()

  it('offers merge targets of the same kind, never itself', () => {
    const restaurants = findManaged(tree, 32)!
    const labels = mergeTargets(tree, restaurants).map((target) => target.label)
    expect(labels).toContain('Alimentación › Mercado')
    expect(labels).toContain('Regalos y donaciones')
    expect(labels).not.toContain('Alimentación › Restaurantes')
    expect(labels.some((label) => label.startsWith('Ingresos'))).toBe(false)
  })

  it('merges a group with categories only into another group', () => {
    const food = findManaged(tree, 30)!
    const labels = mergeTargets(tree, food).map((target) => target.label)
    expect(labels).toContain('Vivienda')
    expect(labels.some((label) => label.includes('›'))).toBe(false)
    expect(labels).not.toContain('Alimentación')
  })
})

describe('categories page', () => {
  it('shows the expense tree by default and switches to income', async () => {
    const { user } = renderApp({ route: '/ajustes/categorias' })
    expect(await screen.findByRole('button', { name: 'Editar grupo Alimentación' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Restaurantes' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Editar grupo Ingresos' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Ingresos' }))
    expect(screen.getByRole('button', { name: 'Editar grupo Ingresos' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Salario' })).toBeInTheDocument()
  })

  it('renames a group and changes its line colour', async () => {
    const { user } = renderApp({ route: '/ajustes/categorias' })
    await user.click(await screen.findByRole('button', { name: 'Editar grupo Transporte' }))
    const sheet = screen.getByRole('dialog', { name: 'Editar Transporte' })
    const name = within(sheet).getByLabelText('Nombre')
    await user.clear(name)
    await user.type(name, 'Movilidad')
    await user.click(within(sheet).getByRole('radio', { name: 'Color 2' }))
    await user.click(within(sheet).getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByText('Categoría actualizada')).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Editar grupo Movilidad' })).toBeInTheDocument()
    expect(db.categories.find((g) => g.id === 40)).toMatchObject({ name: 'Movilidad', color: '#ffb400' })
  })

  it('archives, shows archived and unarchives a category', async () => {
    const { user } = renderApp({ route: '/ajustes/categorias' })
    await user.click(await screen.findByRole('button', { name: 'Gimnasio' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Archivar' }))
    expect(await screen.findByText('Categoría archivada')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Gimnasio' })).not.toBeInTheDocument())

    await user.click(screen.getByRole('checkbox', { name: 'Mostrar archivadas' }))
    await user.click(screen.getByRole('button', { name: /Gimnasio/ }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Desarchivar' }))
    expect(await screen.findByText('Categoría restaurada')).toBeInTheDocument()
    expect(db.categories.find((g) => g.id === 50)?.children.find((c) => c.id === 53)?.is_archived).toBe(false)
  })

  it('merges a category into another', async () => {
    const { user } = renderApp({ route: '/ajustes/categorias' })
    await user.click(await screen.findByRole('button', { name: 'Domicilios' }))
    const sheet = screen.getByRole('dialog')
    await user.selectOptions(within(sheet).getByRole('combobox', { name: 'Combinar con' }), '32')
    await user.click(within(sheet).getByRole('button', { name: 'Combinar' }))
    expect(await screen.findByText('Domicilios se combinó con Alimentación › Restaurantes')).toBeInTheDocument()
  })

  it('creates a group and a category inside a group', async () => {
    const { user } = renderApp({ route: '/ajustes/categorias' })
    await user.click(await screen.findByRole('button', { name: '+ Nuevo grupo' }))
    let sheet = screen.getByRole('dialog', { name: 'Nuevo grupo' })
    await user.type(within(sheet).getByLabelText('Nombre'), 'Mascotas')
    await user.click(within(sheet).getByRole('button', { name: 'Crear' }))
    expect(await screen.findByRole('button', { name: 'Editar grupo Mascotas' })).toBeInTheDocument()

    const transport = screen.getByRole('button', { name: 'Editar grupo Transporte' }).parentElement!
    await user.click(within(transport).getByRole('button', { name: '+ Agregar categoría' }))
    sheet = screen.getByRole('dialog', { name: 'Nueva categoría en Transporte' })
    await user.click(within(sheet).getByRole('button', { name: 'Crear' }))
    expect(within(sheet).getByText('Escribe un nombre.')).toBeInTheDocument()
    await user.type(within(sheet).getByLabelText('Nombre'), 'Bicicleta')
    await user.click(within(sheet).getByRole('button', { name: 'Crear' }))
    expect(await screen.findByRole('button', { name: 'Bicicleta' })).toBeInTheDocument()
  })
})

describe('Ajustes', () => {
  it('lists the latest exchange rates and links to categories', async () => {
    renderApp({ route: '/ajustes' })
    expect(await screen.findByText('$ 4.050')).toBeInTheDocument()
    expect(screen.getByText(/USD · vie 27 nov 2026/)).toBeInTheDocument()
    const menu = screen.getByRole('navigation', { name: 'Secciones de ajustes' })
    expect(within(menu).getByRole('link', { name: /Categorías/ })).toHaveAttribute('href', '/ajustes/categorias')
  })
})
