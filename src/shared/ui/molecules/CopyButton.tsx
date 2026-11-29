import { copyText } from '@/shared/lib/clipboard'
import { Button, type ButtonProps } from '../atoms/Button'
import { showToast } from './toast-store'

interface CopyButtonProps extends Omit<ButtonProps, 'onClick' | 'value'> {
  value: string
  /** Toast shown after copying, e.g. "Clave copiada". */
  copiedMessage?: string
}

/** Copies `value` and confirms with a toast (or explains how to copy it by hand). */
export function CopyButton({ value, copiedMessage = 'Copiado', children = 'Copiar', size = 'sm', ...props }: CopyButtonProps) {
  const copy = async () => {
    const ok = await copyText(value)
    showToast({ message: ok ? copiedMessage : 'No se pudo copiar: selecciónalo y cópialo a mano.' })
  }
  return (
    <Button size={size} onClick={() => void copy()} {...props}>
      {children}
    </Button>
  )
}
