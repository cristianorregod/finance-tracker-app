import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { AppProviders } from '@/app/AppProviders'
import { createQueryClient } from '@/app/query-client'
import { appRoutes } from '@/app/routes'
import { startSession } from '@/shared/api/session'
import { tokenPair } from './fixtures'

interface RenderAppOptions {
  route?: string
  signedIn?: boolean
}

/** Render the whole app (real routes, providers and API client) at a route. */
export function renderApp({ route = '/', signedIn = true }: RenderAppOptions = {}) {
  if (signedIn) startSession(tokenPair(1))
  const router = createMemoryRouter(appRoutes, { initialEntries: [route] })
  const queryClient = createQueryClient()
  queryClient.setDefaultOptions({ queries: { retry: false, staleTime: Infinity }, mutations: { retry: false } })
  const user = userEvent.setup()
  const view = render(
    <AppProviders queryClient={queryClient}>
      <RouterProvider router={router} />
    </AppProviders>,
  )
  return { ...view, router, queryClient, user }
}
