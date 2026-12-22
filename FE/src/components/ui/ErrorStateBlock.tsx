import React from 'react'
import { AlertCircle, RefreshCw } from 'lucide-react'

interface ErrorStateBlockProps {
  message?: string | null
  title?: string
  onRetry?: () => void
  compact?: boolean
}

export const ErrorStateBlock: React.FC<ErrorStateBlockProps> = ({
  message,
  title = 'Không thể tải dữ liệu. Vui lòng thử lại.',
  onRetry,
  compact = false,
}) => {
  return (
    <div
      className={`ui-error-state ${compact ? 'ui-error-state--compact' : ''}`}
      role="alert"
    >
      <div className="ui-error-state-title">
        <AlertCircle size={18} aria-hidden="true" />
        <span>{title}</span>
      </div>
      {message && message !== title && (
        <p className="ui-error-state-message">{message}</p>
      )}
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="btn btn-secondary btn-sm ui-error-state-retry"
        >
          <RefreshCw size={14} aria-hidden="true" />
          <span>Thử lại</span>
        </button>
      )}
    </div>
  )
}
