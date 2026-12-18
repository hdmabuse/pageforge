import { useEffect, useMemo, useState } from 'react'
import { Sparkles, X } from 'lucide-react'
import { useStore, type DialogField, type DialogState } from '../store/editorStore'

type FieldValue = string | boolean

function initialValue(field: DialogField): FieldValue {
  if (field.type === 'checkbox') return field.value === true
  if (field.type === 'select') {
    if (field.value !== undefined) return String(field.value)
    return field.options && field.options.length > 0 ? field.options[0].value : ''
  }
  if (field.value === undefined || field.value === null) return ''
  return String(field.value)
}

function DialogForm({ dialog }: { dialog: DialogState }): React.JSX.Element {
  const closeDialog = useStore((s) => s.closeDialog)
  const [values, setValues] = useState<Record<string, FieldValue>>(() => {
    const init: Record<string, FieldValue> = {}
    for (const f of dialog.fields) init[f.name] = initialValue(f)
    return init
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const firstField = useMemo(
    () => dialog.fields.find((f) => f.type === 'text' || f.type === 'url' || f.type === 'number'),
    [dialog.fields]
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        closeDialog()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [closeDialog])

  const setValue = (name: string, value: FieldValue): void => {
    setValues((prev) => ({ ...prev, [name]: value }))
    setErrors((prev) => (prev[name] ? { ...prev, [name]: '' } : prev))
  }

  const submit = (e: React.FormEvent): void => {
    e.preventDefault()
    const nextErrors: Record<string, string> = {}
    for (const field of dialog.fields) {
      const value = values[field.name]
      if (field.required) {
        if (field.type === 'checkbox') {
          if (value !== true) nextErrors[field.name] = 'Marque esta opção para continuar.'
        } else if (String(value ?? '').trim() === '') {
          nextErrors[field.name] = 'Campo obrigatório.'
        }
      }
      if (field.type === 'number' && typeof value === 'string' && value.trim() !== '') {
        const n = Number(value)
        if (!Number.isFinite(n)) nextErrors[field.name] = 'Informe um número válido.'
        else {
          if (field.min !== undefined && n < field.min) nextErrors[field.name] = `Valor mínimo: ${field.min}.`
          if (field.max !== undefined && n > field.max) nextErrors[field.name] = `Valor máximo: ${field.max}.`
        }
      }
    }
    if (Object.keys(nextErrors).some((k) => nextErrors[k])) {
      setErrors(nextErrors)
      return
    }
    dialog.onSubmit(values)
    closeDialog()
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) closeDialog()
      }}
    >
      <div className={`modal${dialog.wide ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-label={dialog.title}>
        <form onSubmit={submit} noValidate>
          <div className="modal-head">
            <div className="modal-icon">
              <Sparkles size={16} />
            </div>
            <div style={{ minWidth: 0 }}>
              <h3 className="modal-title">{dialog.title}</h3>
              {dialog.description && <p className="modal-desc">{dialog.description}</p>}
            </div>
            <button type="button" className="modal-close" onClick={closeDialog} aria-label="Fechar diálogo">
              <X size={16} />
            </button>
          </div>

          <div className="modal-body">
            <div className="form-grid">
              {dialog.fields.map((field) => {
                const error = errors[field.name]
                const value = values[field.name]
                const common = {
                  className: `input${error ? ' invalid' : ''}`,
                  'aria-invalid': error ? true : undefined
                }
                let control: React.JSX.Element
                if (field.type === 'checkbox') {
                  control = (
                    <label className="check-row">
                      <input
                        type="checkbox"
                        checked={value === true}
                        onChange={(e) => setValue(field.name, e.target.checked)}
                      />
                      <span>{field.label}</span>
                    </label>
                  )
                } else {
                  const text = typeof value === 'string' ? value : ''
                  if (field.type === 'select') {
                    control = (
                      <select
                        {...common}
                        value={text}
                        autoFocus={firstField === field}
                        onChange={(e) => setValue(field.name, e.target.value)}
                      >
                        {(field.options ?? []).map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    )
                  } else if (field.type === 'textarea') {
                    control = (
                      <textarea
                        {...common}
                        rows={field.rows ?? 4}
                        value={text}
                        placeholder={field.placeholder}
                        onChange={(e) => setValue(field.name, e.target.value)}
                      />
                    )
                  } else if (field.type === 'color') {
                    control = (
                      <div className="color-pair">
                        <input
                          type="color"
                          className="input"
                          value={/^#[0-9a-fA-F]{6}$/.test(text) ? text : '#ffffff'}
                          onChange={(e) => setValue(field.name, e.target.value)}
                        />
                        <input
                          {...common}
                          className="input mono"
                          value={text}
                          onChange={(e) => setValue(field.name, e.target.value)}
                        />
                      </div>
                    )
                  } else {
                    const inputType = field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : field.type === 'url' ? 'url' : 'text'
                    control = (
                      <input
                        {...common}
                        type={inputType}
                        value={text}
                        placeholder={field.placeholder}
                        min={field.type === 'number' ? field.min : undefined}
                        max={field.type === 'number' ? field.max : undefined}
                        step={field.type === 'number' ? field.step : undefined}
                        inputMode={field.type === 'number' ? 'decimal' : undefined}
                        autoFocus={firstField === field}
                        onChange={(e) => setValue(field.name, e.target.value)}
                      />
                    )
                  }
                }

                const isFull = field.full || field.type === 'textarea' || field.type === 'checkbox'
                return (
                  <div className={`field${isFull ? ' full' : ''}`} key={field.name}>
                    {field.type !== 'checkbox' && (
                      <label htmlFor={`dlg-${dialog.id}-${field.name}`}>
                        {field.label}
                        {field.required && <span className="req">*</span>}
                      </label>
                    )}
                    {control}
                    {field.suffix && !error && <span className="hint">{field.suffix}</span>}
                    {field.hint && !error && <span className="hint">{field.hint}</span>}
                    {error && (
                      <span className="hint" style={{ color: 'var(--red)' }} role="alert">
                        {error}
                      </span>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          <div className="modal-foot">
            <span className="foot-note">
              <span className="kbd">Esc</span> cancela · <span className="kbd">Enter</span> confirma
            </span>
            <button type="button" className="btn" onClick={closeDialog}>
              Cancelar
            </button>
            <button type="submit" className="btn primary">
              {dialog.submitLabel ?? 'Inserir'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

/** Diálogos de formulário abertos pelo store (barra Inserir, gravação de comandos etc.). */
export function GenericDialog(): React.JSX.Element | null {
  const dialog = useStore((s) => s.dialog)
  if (!dialog) return null
  return <DialogForm key={dialog.id} dialog={dialog} />
}
