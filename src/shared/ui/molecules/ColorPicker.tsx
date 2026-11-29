import type { CSSProperties } from 'react'
import { useId } from 'react'
import styles from './ColorPicker.module.css'

interface ColorPickerProps {
  label: string
  colors: readonly string[]
  value: string
  onChange: (color: string) => void
}

/** Metro-line colour choice as a radio group of stations. */
export function ColorPicker({ label, colors, value, onChange }: ColorPickerProps) {
  const name = useId()
  return (
    <div role="radiogroup" aria-label={label} className={styles.swatches}>
      {colors.map((color, index) => (
        <label key={color} className={styles.swatch} style={{ '--c': color } as CSSProperties}>
          <input
            type="radio"
            name={name}
            value={color}
            checked={value === color}
            onChange={() => onChange(color)}
            aria-label={`Color ${index + 1}`}
          />
          <span aria-hidden="true" />
        </label>
      ))}
    </div>
  )
}
