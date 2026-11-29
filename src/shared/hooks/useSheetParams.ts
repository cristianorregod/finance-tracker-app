import { useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router'

/**
 * Sheets live in the URL search params (?tx=12, ?nuevo=gasto, ?editar=12…), so they work
 * on any route, survive a reload and close with the back button.
 */
export const SHEET_PARAMS = ['tx', 'nuevo', 'editar', 'desde', 'hacia', 'monto', 'desc', 'pagar', 'linea', 'cubre', 'meta', 'credito', 'pago', 'plantilla'] as const

interface SheetState {
  sheet?: boolean
}

export function useSheetParams() {
  const navigate = useNavigate()
  const location = useLocation()
  const openedHere = Boolean((location.state as SheetState | null)?.sheet)

  const withoutSheet = useCallback(() => {
    const params = new URLSearchParams(location.search)
    SHEET_PARAMS.forEach((key) => params.delete(key))
    return params
  }, [location.search])

  /** Open a sheet. From another sheet it replaces it, so back still returns to the page. */
  const openSheet = useCallback(
    (values: Record<string, string>) => {
      const params = withoutSheet()
      Object.entries(values).forEach(([key, value]) => params.set(key, value))
      void navigate(
        { pathname: location.pathname, search: `?${params.toString()}` },
        { state: { sheet: true }, replace: openedHere },
      )
    },
    [navigate, location.pathname, withoutSheet, openedHere],
  )

  const closeSheet = useCallback(() => {
    if (openedHere) {
      void navigate(-1)
      return
    }
    const params = withoutSheet().toString()
    void navigate({ pathname: location.pathname, search: params ? `?${params}` : '' }, { replace: true })
  }, [navigate, location.pathname, withoutSheet, openedHere])

  return { openSheet, closeSheet, params: new URLSearchParams(location.search) }
}
