import React from 'react'
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react'

export type ToastVariant = 'success' | 'info' | 'warning' | 'error'

export interface ToastData {
  id: string
  variant: ToastVariant
  message: string
  title?: string
  duration: number
}

interface ToastProps {
  toast: ToastData
  onDismiss: (id: string) => void
}

const variantMeta: Record<
  ToastVariant,
  {
    icon: React.ComponentType<{ size?: number; className?: string }>
    defaultTitle: string
  }
> = {
  success: { icon: CheckCircle2, defaultTitle: 'Thành công' },
  info: { icon: Info, defaultTitle: 'Thông báo' },
  warning: { icon: AlertTriangle, defaultTitle: 'Cảnh báo' },
  error: { icon: XCircle, defaultTitle: 'Lỗi' },
}

export const Toast: React.FC<ToastProps> = ({ toast, onDismiss }) => {
  const { icon: Icon, defaultTitle } = variantMeta[toast.variant]

  return (
    <div
      className={`ui-toast ui-toast--${toast.variant}`}
      role={toast.variant === 'error' ? 'alert' : 'status'}
      aria-live={toast.variant === 'error' ? 'assertive' : 'polite'}
    >
      <div className={`ui-toast-icon ui-toast-icon--${toast.variant}`} aria-hidden="true">
        <Icon size={18} />
      </div>

      <div className="ui-toast-body">
        <div className="ui-toast-title">{toast.title || defaultTitle}</div>
        <p className="ui-toast-message">{toast.message}</p>
      </div>

      <button
        type="button"
        className="ui-toast-close"
        onClick={() => onDismiss(toast.id)}
        aria-label="Đóng thông báo"
        title="Đóng"
      >
        <X size={15} />
      </button>
    </div>
  )
}
