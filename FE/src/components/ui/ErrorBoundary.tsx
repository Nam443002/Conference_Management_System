import React from 'react'
import { AlertTriangle, Home, RefreshCw } from 'lucide-react'

interface ErrorBoundaryProps {
  children: React.ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
  errorMessage: string | null
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props)
    this.state = {
      hasError: false,
      errorMessage: null,
    }
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Đã xảy ra lỗi không xác định.',
    }
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    console.error('Unhandled React error:', error, errorInfo)
  }

  private handleReload = () => {
    window.location.reload()
  }

  private handleGoHome = () => {
    window.location.assign('/dashboard')
  }

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children
    }

    return (
      <div className="page-container" style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="craft-surface empty-content-card" style={{ maxWidth: '540px', width: '100%' }}>
          <div className="empty-content-inner">
            <div className="empty-content-icon-wrap" aria-hidden="true">
              <AlertTriangle size={28} color="#DC2626" />
            </div>
            <h2 className="empty-content-title">Đã xảy ra lỗi giao diện</h2>
            <p className="empty-content-subtitle">
              Ứng dụng gặp sự cố ngoài dự kiến khi hiển thị trang này. Bạn có thể tải lại trang hoặc quay về bảng điều khiển.
            </p>
            {import.meta.env.DEV && this.state.errorMessage && (
              <pre
                className="font-mono-code text-xs"
                style={{
                  marginTop: '14px',
                  padding: '10px 12px',
                  backgroundColor: '#FEF2F2',
                  border: '1px solid #FECACA',
                  borderRadius: '8px',
                  color: '#991B1B',
                  textAlign: 'left',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  width: '100%',
                }}
              >
                {this.state.errorMessage}
              </pre>
            )}
            <div className="flex flex-wrap items-center justify-center gap-3" style={{ marginTop: '20px' }}>
              <button type="button" className="btn btn-primary" onClick={this.handleReload}>
                <RefreshCw size={15} />
                <span>Tải lại trang</span>
              </button>
              <button type="button" className="btn btn-secondary" onClick={this.handleGoHome}>
                <Home size={15} />
                <span>Về trang chủ</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }
}
