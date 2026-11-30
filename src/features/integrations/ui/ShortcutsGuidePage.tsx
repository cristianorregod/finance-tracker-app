import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { CopyButton } from '@/shared/ui/molecules/CopyButton'
import { PageHeader } from '@/shared/ui/molecules/PageHeader'
import { Panel } from '@/shared/ui/molecules/Panel'
import {
  CONFIRMATION_FIELD,
  ERROR_FIELD,
  shortcutValues,
  TEXT_FIELD,
  WALLET_FIELDS,
} from '../model/shortcuts'
import styles from './Integrations.module.css'

/** A value to type into a Shortcuts action, with a copy button. */
function CopyValue({ label, value, display }: { label: string; value: string; display?: ReactNode }) {
  return (
    <div className={styles.copyRow}>
      <div className={styles.copyText}>
        <span>{label}</span>
        <code>{display ?? value}</code>
      </div>
      <CopyButton value={value} aria-label={`Copiar ${label === label.toUpperCase() ? label : label.toLowerCase()}`} />
    </div>
  )
}

/** Más → Atajos de iPhone: step-by-step setup of the dictation shortcut and the Wallet automation. */
export function ShortcutsGuidePage() {
  const values = shortcutValues()

  return (
    <>
      <PageHeader
        title="Atajos de iPhone"
        sub="Registra gastos con Siri o automáticamente al pagar con Apple Pay."
        back={{ to: '/ajustes', label: 'Ajustes', mobileOnly: true }}
      />
      <div className={styles.guide}>
        <Panel title="Antes de empezar">
          <p>
            Crea una clave con el permiso «Registrar movimientos» en <Link to="/ajustes/api-keys">API keys</Link> y
            cópiala: solo se muestra una vez. Estos son los valores que piden los atajos:
          </p>
          <CopyValue label="URL" value={values.url} />
          <CopyValue label="Método" value={values.method} />
          <CopyValue label="Encabezado" value={values.authHeader} />
          <CopyValue
            label="Valor del encabezado"
            value={values.authValue}
            display={
              <>
                Bearer <em>tu API key</em>
              </>
            }
          />
        </Panel>

        <Panel title="a) «Oye Siri, gasto»">
          <ol className={styles.steps}>
            <li>
              En la app Atajos toca <b>+</b> y llama al atajo <b>Gasto</b>: es la frase que le dirás a Siri.
            </li>
            <li>
              Agrega <b>Solicitar entrada</b> (Ask for Input), de tipo Texto, con la pregunta «¿Qué gasto registro?».
            </li>
            <li>
              Agrega <b>Obtener contenido de URL</b> (Get Contents of URL) con la URL de arriba, método POST, el
              encabezado Authorization y un cuerpo JSON con el campo <code>{TEXT_FIELD}</code> (Texto) ={' '}
              <i>Entrada proporcionada</i>.
            </li>
            <li>
              Agrega <b>Obtener valor del diccionario</b> (Get Dictionary Value) con la clave{' '}
              <code>{CONFIRMATION_FIELD}</code>.
            </li>
            <li>
              Agrega <b>Hablar texto</b> (Speak Text) con ese valor. Si llega vacío, lee <code>{ERROR_FIELD}</code>:
              trae el motivo, por ejemplo que no encontró el monto.
            </li>
            <li>Prueba: «Oye Siri, gasto» → «45 mil almuerzo con la visa».</li>
            <li>
              También registra transferencias entre tus cuentas: «transferí 20 mil de nómina a ahorros». Entre pesos y
              dólares di cuánto recibiste («… recibí 480 dólares»); si no lo dices, se estima con la TRM del día.
            </li>
          </ol>
          <CopyValue label="Campo del cuerpo" value={TEXT_FIELD} />
          <CopyValue label="Clave de la respuesta" value={CONFIRMATION_FIELD} />
        </Panel>

        <Panel title="b) Compras con Apple Pay">
          <ol className={styles.steps}>
            <li>
              En Atajos ve a <b>Automatización</b> → <b>+</b> → <b>Transacción</b> (Transaction). Elige tus tarjetas
              y marca <b>Ejecutar inmediatamente</b>.
            </li>
            <li>
              Agrega <b>Obtener contenido de URL</b> con la misma URL, método y encabezado, y un cuerpo JSON con estos
              campos de tipo Texto, tomados de la <i>Entrada del atajo</i>:
              <ul>
                {WALLET_FIELDS.map(({ field, input }) => (
                  <li key={field}>
                    <code>{field}</code> = {input}
                  </li>
                ))}
              </ul>
            </li>
            <li>
              Opcional: agrega el encabezado <code>{values.idempotencyHeader}</code> con el comercio, el importe y la
              fecha actual, para que una misma compra no se registre dos veces.
            </li>
            <li>
              Agrega <b>Obtener valor del diccionario</b> con la clave <code>{CONFIRMATION_FIELD}</code> y luego{' '}
              <b>Mostrar notificación</b> (Show Notification) con ese valor.
            </li>
            <li>
              En <Link to="/cuentas">Cuentas</Link>, edita la tarjeta y agrégale como alias el nombre que muestra
              Wallet (por ejemplo «visa banco a»).
            </li>
          </ol>
          <CopyValue label="Encabezado opcional" value={values.idempotencyHeader} />
        </Panel>

        <Panel title="Ten en cuenta">
          <ul className={styles.steps}>
            <li>
              La automatización de Wallet necesita iOS 17 o posterior y solo se dispara con pagos de Apple Pay, no con
              la tarjeta física ni con compras en línea.
            </li>
            <li>Si no hay conexión, el atajo no reintenta: registra ese gasto en la app.</li>
            <li>
              Cuando la respuesta dice «No estoy seguro…», el movimiento quedó registrado con la cuenta o la categoría
              por defecto: revísalo en Movimientos.
            </li>
          </ul>
        </Panel>
      </div>
    </>
  )
}
