import { describeError } from '@/shared/api/errors'
import type { ApiKey } from '@/shared/api/types'
import { Button } from '@/shared/ui/atoms/Button'
import { FormError } from '@/shared/ui/molecules/FormError'
import { Sheet, SheetHeader } from '@/shared/ui/molecules/Sheet'
import { showToast } from '@/shared/ui/molecules/toast-store'
import { useRevokeApiKey } from '../api/api-keys'
import styles from './Integrations.module.css'

/** Confirm before revoking: it cannot be undone and breaks every shortcut using the key. */
export function RevokeApiKeySheet({ apiKey, onClose }: { apiKey: ApiKey; onClose: () => void }) {
  const revoke = useRevokeApiKey()
  const title = `¿Revocar «${apiKey.name}»?`

  const confirm = () =>
    revoke.mutate(apiKey.id, {
      onSuccess: () => {
        onClose()
        showToast({ message: 'API key revocada' })
      },
    })

  return (
    <Sheet label={title} onClose={onClose}>
      <SheetHeader onClose={onClose}>
        <h2>{title}</h2>
      </SheetHeader>
      <p>
        Los atajos e integraciones que usan <code>{apiKey.prefix}</code> dejarán de funcionar de inmediato. No se puede
        deshacer.
      </p>
      <FormError>{revoke.error ? describeError(revoke.error) : null}</FormError>
      <div className={styles.actions}>
        <Button onClick={onClose}>Cancelar</Button>
        <Button variant="danger" onClick={confirm} disabled={revoke.isPending}>
          Revocar
        </Button>
      </div>
    </Sheet>
  )
}
