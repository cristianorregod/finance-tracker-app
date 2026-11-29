import { useMe } from '@/features/auth/api/queries'
import { PageHeader } from '@/shared/ui/molecules/PageHeader'

export function WelcomePage() {
  const me = useMe()
  return <PageHeader title={`Hola${me.data ? `, ${me.data.name}` : ''}`} />
}
