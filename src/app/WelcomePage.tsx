import { useLogout, useMe } from '@/features/auth/api/queries'
import { Button } from '@/shared/ui/atoms/Button'

export function WelcomePage() {
  const me = useMe()
  const logout = useLogout()
  return (
    <main style={{ padding: 24 }}>
      <h1>Hola{me.data ? `, ${me.data.name}` : ''}</h1>
      <Button onClick={() => logout.mutate()}>Cerrar sesión</Button>
    </main>
  )
}
