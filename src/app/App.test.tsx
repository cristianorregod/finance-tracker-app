import { render, screen } from '@testing-library/react'
import { App } from './App'
import { describe, expect, it } from 'vitest'

describe('App', () => {
  it('renders the brand', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: 'Finanzas' })).toBeInTheDocument()
  })
})
