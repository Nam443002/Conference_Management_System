import React, { useEffect, useId, useRef } from 'react'
import { AlertTriangle, Info, ShieldAlert, X } from 'lucide-react'

export type ConfirmVariant = 'primary' | 'warning' | 'danger'

export interface ConfirmDialogProps {
  isOpen: boolean
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  variant?: ConfirmVariant
  loading?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  title,
  message,
  confirmLabel = 'Xác nhận',
  cancelLabel = 'Hủy',
  variant = 'primary',
  loading = false,
  onConfirm,
  onCancel,
}) => {
  const titleId = useId()
  const descId = useId()
  const cancelBtnRef = useRef<HTMLButtonElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!isOpen) return
    previousFocusRef.current = document.activeElement as HTMLElement | null
    cancelBtnRef.current?.focus()

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) {
        onCancel()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      previousFocusRef.current?.focus()
    }
  }, [isOpen, loading, onCancel])

  if (!isOpen) return null

  const Icon =
    variant === 'danger'
      ? ShieldAlert
      : variant === 'warning'
      ? AlertTriangle
      : Info

  return (
    <div
      className="ui-dialog-overlay"
      onClick={() => {
        if (!loading) onCancel()
      }}
    >
      <div
        className="ui-dialog-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ui-dialog-header">
          <div className="ui-dialog-title-group">
            <div className={`ui-dialog-badge ui-dialog-badge--${variant}`} aria-hidden="true">
              <Icon size={18} />
            </div>
            <h3 id={titleId} className="ui-dialog-title">
              {title}
            </h3>
          </div>
          <button
            type="button"
            className="ui-dialog-close"
            onClick={onCancel}
            disabled={loading}
            aria-label="Đóng hộp thoại"
          >
            <X size={18} />
          </button>
        </div>

        <p id={descId} className="ui-dialog-message">
          {message}
        </p>

        <div className="ui-dialog-actions">
          <button
            ref={cancelBtnRef}
            type="button"
            className="btn btn-secondary"
            onClick={onCancel}
            disabled={loading}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`btn ui-dialog-confirm--${variant}`}
            onClick={onConfirm}
            disabled={loading}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
