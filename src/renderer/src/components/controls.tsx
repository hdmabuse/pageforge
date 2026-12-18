import { useEffect, useRef, useState } from 'react'
import { colorToHex } from '../lib/util'

export type DraftInputProps = Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  'value' | 'onChange' | 'onBlur' | 'onFocus' | 'onKeyDown'
> & {
  value: string
  onCommit: (value: string) => void
  inputRef?: React.Ref<HTMLInputElement>
}

/**
 * Campo de texto que só confirma o valor no blur (ou Enter). Escape restaura o valor atual.
 * Mantém um rascunho local para não disparar gravações no documento a cada tecla.
 */
export function DraftInput({ value, onCommit, className, inputRef, ...rest }: DraftInputProps): React.JSX.Element {
  const [draft, setDraft] = useState(value)
  const focusedRef = useRef(false)

  useEffect(() => {
    if (!focusedRef.current) setDraft(value)
  }, [value])

  return (
    <input
      {...rest}
      ref={inputRef}
      className={`input${className ? ` ${className}` : ''}`}
      value={draft}
      onFocus={() => {
        focusedRef.current = true
      }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        focusedRef.current = false
        if (draft !== value) onCommit(draft)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          ;(e.target as HTMLInputElement).blur()
        } else if (e.key === 'Escape') {
          setDraft(value)
          focusedRef.current = false
          ;(e.target as HTMLInputElement).blur()
        }
      }}
    />
  )
}

export interface SelectInputProps {
  value: string
  options: Array<[string, string]>
  onCommit: (value: string) => void
  title?: string
  ariaLabel?: string
}

export function SelectInput({ value, options, onCommit, title, ariaLabel }: SelectInputProps): React.JSX.Element {
  const has = options.some(([v]) => v === value)
  return (
    <select
      className="input"
      title={title}
      aria-label={ariaLabel}
      value={value}
      onChange={(e) => onCommit(e.target.value)}
    >
      {!has && <option value={value}>{value || 'Padrão'}</option>}
      {options.map(([v, label]) => (
        <option key={v} value={v}>
          {label}
        </option>
      ))}
    </select>
  )
}

/** Cor com seletor visual + campo de texto (aceita nome, #hex ou rgb()). */
export function ColorInput({
  value,
  onCommit,
  title
}: {
  value: string
  onCommit: (value: string) => void
  title?: string
}): React.JSX.Element {
  return (
    <div className="color-pair">
      <input
        type="color"
        className="input"
        title={title}
        aria-label={title}
        value={colorToHex(value, '#000000')}
        onChange={(e) => onCommit(e.target.value)}
      />
      <DraftInput
        value={value}
        onCommit={(v) => onCommit(v.trim())}
        title={title}
        className="mono"
        aria-label={title}
      />
    </div>
  )
}
