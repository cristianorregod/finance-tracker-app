import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterAll, afterEach, beforeAll } from 'vitest'
import { resetSession } from '@/shared/api/session'
import { resetToasts } from '@/shared/ui/molecules/toast-store'
import { resetDb } from './db'
import { server } from './server'

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))

afterEach(() => {
  cleanup()
  server.resetHandlers()
  resetDb()
  resetSession()
  resetToasts()
  delete document.documentElement.dataset.theme
  document.body.style.overflow = ''
  localStorage.clear()
})

afterAll(() => server.close())
