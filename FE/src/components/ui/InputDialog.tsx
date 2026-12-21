import React, { useEffect, useId, useRef, useState } from 'react'
import { Edit3, X } from 'lucide-react'

export interface InputDialogProps {
  isOpen: boolean
  title: string
  message?: string
  label?: string
  placeholder?: string
  defaultValue?: string
  confirmLabel?: string
  cancelLabel?: string
  validate?: (value: string) => string | null
  onConfirm: (value: string) => void
  onCancel: () => void
}

type InputDialogInnerProps = Omit<InputDialogProps, 'isOpen'>

const InputDialogBody: React.FC<InputDialogInnerProps> = ({
  title,
  message,
  label,
  placeholder = 'Nhập nội dung...',
  defaultValue = '',
  confirmLabel = 'Xác nhận',
  cancelLabel = 'Hủy',
  validate,
  onConfirm,
  onCancel,
}) => {
  const titleId = useId()
  const inputId = useId()
  const [value, setValue] = useState(defaultValue)
  const [validationError, setValidationError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    previousFocusRef.current = document.activeElement as HTMLElement | null
    const timer = setTimeout(() => inputRef.current?.focus(), 0)

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCancel()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('keydown', handleKeyDown)
      previousFocusRef.current?.focus()
    }
  }, [onCancel])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (validate) {
      const err = validate(value)
      if (err) {
        setValidationError(err)
        return
      }
    }
    onConfirm(value)
  }

  return (
    <div className="ui-dialog-overlay" onClick={onCancel}>
      <div
        className="ui-dialog-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ui-dialog-header">
          <div className="ui-dialog-title-group">
            <div className="ui-dialog-badge ui-dialog-badge--primary" aria-hidden="true">
              <Edit3 size={18} />
            </div>
            <h3 id={titleId} className="ui-dialog-title">
              {title}
            </h3>
          </div>
          <button
            type="button"
            className="ui-dialog-close"
            onClick={onCancel}
            aria-label="Đóng hộp thoại"
          >
            <X size={18} />
          </button>
        </div>

        {message && <p className="ui-dialog-message">{message}</p>}

        <form onSubmit={handleSubmit} className="ui-dialog-form">
          {label && (
            <label htmlFor={inputId} className="ui-dialog-label">
              {label}
            </label>
          )}
          <input
            ref={inputRef}
            id={inputId}
            type="text"
            className="enterprise-input ui-dialog-input"
            placeholder={placeholder}
            value={value}
            onChange={(e) => {
              setValue(e.target.value)
              if (validationError) setValidationError(null)
            }}
          />
          {validationError && (
            <p className="ui-dialog-error" role="alert">
              {validationError}
            </p>
          )}

          <div className="ui-dialog-actions">
            <button type="button" className="btn btn-secondary" onClick={onCancel}>
              {cancelLabel}
            </button>
            <button type="submit" className="btn btn-primary">
              {confirmLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export const InputDialog: React.FC<InputDialogProps> = ({ isOpen, ...props }) => {
  if (!isOpen) return null
  return <InputDialogBody key={props.defaultValue ?? ''} {...props} />
}
