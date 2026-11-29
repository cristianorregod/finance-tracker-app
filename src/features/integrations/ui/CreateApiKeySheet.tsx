import { type FormEvent, useEffect, useRef, useState } from 'react'
import { describeError } from '@/shared/api/errors'
import type { ApiKeyScope, CreatedApiKey } from '@/shared/api/types'
import { Button } from '@/shared/ui/atoms/Button'
import { Input, Select } from '@/shared/ui/atoms/Input'
import { CopyButton } from '@/shared/ui/molecules/CopyButton'
import { Field, FieldGroup } from '@/shared/ui/molecules/Field'
import { FormError } from '@/shared/ui/molecules/FormError'
import { Sheet, SheetHeader } from '@/shared/ui/molecules/Sheet'
import { Toggle } from '@/shared/ui/molecules/Toggle'
import { useCreateApiKey } from '../api/api-keys'
import {
  emptyKeyForm,
  EXPIRY_OPTIONS,
  type ExpiryChoice,
  type KeyFormErrors,
  type KeyFormValues,
  MAX_KEY_NAME,
  SCOPE_OPTIONS,
  toCreateKeyBody,
  validateKeyForm,
} from '../model/api-keys'
import styles from './Integrations.module.css'

/**
 * Create an API key. After saving, the same sheet shows the whole key once; it only lives in
 * this component's state and is gone when the sheet closes.
 */
export function CreateApiKeySheet({ onClose }: { onClose: () => void }) {
  const [values, setValues] = useState<KeyFormValues>(emptyKeyForm)
  const [errors, setErrors] = useState<KeyFormErrors>({})
  const [created, setCreated] = useState<CreatedApiKey | null>(null)
  const create = useCreateApiKey()
  const freshRef = useRef<HTMLDivElement>(null)

  // The form is replaced by the key: move focus to its copy button.
  useEffect(() => {
    if (created) freshRef.current?.querySelector('button')?.focus()
  }, [created])

  const toggleScope = (scope: ApiKeyScope, checked: boolean) =>
    setValues((current) => ({
      ...current,
      scopes: checked ? [...current.scopes, scope] : current.scopes.filter((value) => value !== scope),
    }))

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const found = validateKeyForm(values)
    setErrors(found)
    if (Object.keys(found).length) return
    create.mutate(toCreateKeyBody(values), { onSuccess: setCreated })
  }

  const title = created ? 'API key creada' : 'Nueva API key'
  return (
    <Sheet label={title} onClose={onClose}>
      <SheetHeader onClose={onClose}>
        <h2>{title}</h2>
      </SheetHeader>
      {created ? (
        <>
          <div ref={freshRef} className={styles.fresh}>
            <p>
              <strong>Cópiala ahora: no se volverá a mostrar.</strong> Quien la tenga puede usar tu cuenta con estos
              permisos. Pégala solo en el atajo.
            </p>
            <code className={styles.secret}>{created.key}</code>
            <CopyButton value={created.key} copiedMessage="Clave copiada">
              Copiar clave
            </CopyButton>
          </div>
          <Button variant="primary" size="big" onClick={onClose}>
            Listo, ya la copié
          </Button>
        </>
      ) : (
        <form onSubmit={submit} noValidate>
          <Field label="Nombre" error={errors.name} hint="Para reconocerla después, por ejemplo el dispositivo.">
            <Input
              data-autofocus
              value={values.name}
              maxLength={MAX_KEY_NAME}
              autoComplete="off"
              onChange={(event) => setValues((current) => ({ ...current, name: event.target.value }))}
              aria-invalid={errors.name ? true : undefined}
            />
          </Field>
          <FieldGroup label="Permisos" className={styles.scopes}>
            {SCOPE_OPTIONS.map((option) => (
              <Toggle
                key={option.value}
                checked={values.scopes.includes(option.value)}
                onChange={(checked) => toggleScope(option.value, checked)}
              >
                <span>
                  {option.label}
                  <span className={styles.scopeHint}>{option.hint}</span>
                </span>
              </Toggle>
            ))}
            {errors.scopes ? <span className={styles.expired}>{errors.scopes}</span> : null}
          </FieldGroup>
          <Field label="Vencimiento">
            <Select
              value={values.expiry}
              onChange={(event) =>
                setValues((current) => ({ ...current, expiry: event.target.value as ExpiryChoice }))
              }
            >
              {EXPIRY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
          <FormError>{create.error ? describeError(create.error) : null}</FormError>
          <Button type="submit" variant="primary" size="big" disabled={create.isPending}>
            Crear API key
          </Button>
        </form>
      )}
    </Sheet>
  )
}
