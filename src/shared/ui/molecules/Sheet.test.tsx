import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { Sheet, SheetHeader } from './Sheet'

function Harness() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)}>Abrir</button>
      {open ? (
        <Sheet label="Movimiento" onClose={() => setOpen(false)}>
          <SheetHeader onClose={() => setOpen(false)}>
            <h2>Movimiento</h2>
          </SheetHeader>
          <input aria-label="Monto" data-autofocus />
        </Sheet>
      ) : null}
    </>
  )
}

describe('Sheet', () => {
  it('focuses the marked field, closes on Escape and returns focus', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    const opener = screen.getByRole('button', { name: 'Abrir' })
    await user.click(opener)

    expect(screen.getByRole('dialog', { name: 'Movimiento' })).toBeInTheDocument()
    expect(screen.getByLabelText('Monto')).toHaveFocus()
    expect(document.body.style.overflow).toBe('hidden')

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(opener).toHaveFocus()
    expect(document.body.style.overflow).toBe('')
  })

  it('keeps Tab inside the dialog', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Abrir' }))
    await user.tab()
    expect(screen.getByRole('button', { name: 'Cerrar' })).toHaveFocus()
  })
})
