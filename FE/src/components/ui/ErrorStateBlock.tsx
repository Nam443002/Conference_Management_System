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
      className="flex flex-col items-center justify-center gap-2.5 text-center"
      style={{ padding: compact ? '24px 16px' : '40px 24px' }}
      role="alert"
    >
      <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: '#DC2626' }}>
        <AlertCircle size={18} />
        <span>{title}</span>
      </div>
      {message && message !== title && (
        <p className="text-xs text-slate-600" style={{ maxWidth: '520px', margin: 0 }}>
          {message}
        </p>
      )}
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="btn btn-secondary btn-sm"
          style={{ marginTop: '4px' }}
        >
          <RefreshCw size={14} />
          <span>Thử lại</span>
        </button>
      )}
    </div>
  )
}
