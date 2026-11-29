import { useState } from 'react'
import { Link } from 'react-router'
import { describeError } from '@/shared/api/errors'
import type { ApiKey } from '@/shared/api/types'
import { Button } from '@/shared/ui/atoms/Button'
import { PageHeader } from '@/shared/ui/molecules/PageHeader'
import { EmptyState, Panel } from '@/shared/ui/molecules/Panel'
import { useApiKeys } from '../api/api-keys'
import { expiryLabel, isExpired, lastUsedLabel, scopeLabel } from '../model/api-keys'
import { CreateApiKeySheet } from './CreateApiKeySheet'
import styles from './Integrations.module.css'
import { RevokeApiKeySheet } from './RevokeApiKeySheet'

/** Más → API keys: list, create (the key is shown once) and revoke. */
export function ApiKeysPage() {
  const keys = useApiKeys()
  const [creating, setCreating] = useState(false)
  const [revoking, setRevoking] = useState<ApiKey | null>(null)

  return (
    <>
      <PageHeader
        title="API keys"
        sub="Para registrar movimientos desde Atajos de iPhone sin abrir la app."
        back={{ to: '/ajustes', label: 'Ajustes', mobileOnly: true }}
        actions={
          <Button size="sm" onClick={() => setCreating(true)}>
            Crear API key
          </Button>
        }
      />
      <Panel>
        {keys.error ? (
          <EmptyState>{describeError(keys.error)}</EmptyState>
        ) : keys.isPending ? (
          <EmptyState>Cargando…</EmptyState>
        ) : keys.data.length === 0 ? (
          <EmptyState>Sin API keys.</EmptyState>
        ) : (
          <ul className={styles.keys} aria-label="API keys">
            {keys.data.map((key) => (
              <ApiKeyItem key={key.id} apiKey={key} onRevoke={() => setRevoking(key)} />
            ))}
          </ul>
        )}
      </Panel>
      <p className={styles.note}>
        Cada clave solo puede hacer lo que permiten sus permisos. Si se pierde el teléfono o la clave queda expuesta,
        revócala y crea otra. Mira cómo usarla en <Link to="/ajustes/atajos">Atajos de iPhone</Link>.
      </p>
      {creating ? <CreateApiKeySheet onClose={() => setCreating(false)} /> : null}
      {revoking ? <RevokeApiKeySheet apiKey={revoking} onClose={() => setRevoking(null)} /> : null}
    </>
  )
}

function ApiKeyItem({ apiKey, onRevoke }: { apiKey: ApiKey; onRevoke: () => void }) {
  return (
    <li className={styles.key}>
      <div className={styles.keyHead}>
        <div className={styles.keyText}>
          <strong>{apiKey.name}</strong>
          <span>{apiKey.scopes.map(scopeLabel).join(' · ')}</span>
          <span>
            {lastUsedLabel(apiKey)} ·{' '}
            <span className={isExpired(apiKey) ? styles.expired : undefined}>{expiryLabel(apiKey)}</span>
          </span>
        </div>
        <Button size="sm" onClick={onRevoke} aria-label={`Revocar ${apiKey.name}`}>
          Revocar
        </Button>
      </div>
      <code className={styles.prefix}>{apiKey.prefix}_••••••••</code>
    </li>
  )
}
