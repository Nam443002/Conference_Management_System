import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { Toast, type ToastData, type ToastVariant } from './Toast'

const MAX_VISIBLE_TOASTS = 3
const DUPLICATE_SUPPRESS_WINDOW_MS = 2000

const DEFAULT_DURATIONS: Record<ToastVariant, number> = {
  success: 3000,
  info: 4000,
  warning: 5000,
  error: 6000,
}

export interface ShowToastOptions {
  variant?: ToastVariant
  title?: string
  duration?: number
}

interface ToastContextValue {
  showToast: (message: string, options?: ShowToastOptions) => string
  success: (message: string, title?: string) => string
  info: (message: string, title?: string) => string
  warning: (message: string, title?: string) => string
  error: (message: string, title?: string) => string
  dismiss: (id: string) => void
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined)

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [visibleToasts, setVisibleToasts] = useState<ToastData[]>([])
  const queueRef = useRef<ToastData[]>([])
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())
  const recentKeysRef = useRef<Map<string, { id: string; at: number }>>(new Map())
  const counterRef = useRef(0)

  const clearTimer = useCallback((id: string) => {
    const existing = timersRef.current.get(id)
    if (existing) {
      clearTimeout(existing)
      timersRef.current.delete(id)
    }
  }, [])

  const scheduleDismissRef = useRef<(toast: ToastData) => void>(() => {})

  const dismiss = useCallback(
    (id: string) => {
      clearTimer(id)
      setVisibleToasts((prev) => {
        const next = prev.filter((item) => item.id !== id)
        if (next.length < MAX_VISIBLE_TOASTS && queueRef.current.length > 0) {
          const promoted = queueRef.current.shift()
          if (promoted) {
            scheduleDismissRef.current(promoted)
            return [...next, promoted]
          }
        }
        return next
      })
    },
    [clearTimer],
  )

  const scheduleDismiss = useCallback(
    (toast: ToastData) => {
      if (toast.duration <= 0) return
      clearTimer(toast.id)
      const timer = setTimeout(() => {
        dismiss(toast.id)
      }, toast.duration)
      timersRef.current.set(toast.id, timer)
    },
    [clearTimer, dismiss],
  )

  useEffect(() => {
    scheduleDismissRef.current = scheduleDismiss
  }, [scheduleDismiss])

  useEffect(() => {
    const timers = timersRef.current
    return () => {
      timers.forEach((timer) => clearTimeout(timer))
      timers.clear()
    }
  }, [])

  const showToast = useCallback(
    (message: string, options?: ShowToastOptions): string => {
      const normalizedMsg = message.trim()
      const variant: ToastVariant = options?.variant ?? 'info'
      const dedupKey = `${variant}::${normalizedMsg}`
      const now = Date.now()
      const existing = recentKeysRef.current.get(dedupKey)
      if (existing && now - existing.at < DUPLICATE_SUPPRESS_WINDOW_MS) {
        return existing.id
      }

      counterRef.current += 1
      const duration = options?.duration ?? DEFAULT_DURATIONS[variant]
      const item: ToastData = {
        id: `toast-${now}-${counterRef.current}`,
        variant,
        message: normalizedMsg,
        title: options?.title,
        duration,
      }
      recentKeysRef.current.set(dedupKey, { id: item.id, at: now })

      setVisibleToasts((prev) => {
        if (prev.some((t) => t.variant === variant && t.message === normalizedMsg)) {
          return prev
        }
        if (prev.length < MAX_VISIBLE_TOASTS) {
          scheduleDismiss(item)
          return [...prev, item]
        }
        if (!queueRef.current.some((t) => t.variant === variant && t.message === normalizedMsg)) {
          queueRef.current.push(item)
        }
        return prev
      })

      return item.id
    },
    [scheduleDismiss],
  )

  const success = useCallback(
    (message: string, title?: string) =>
      showToast(message, { variant: 'success', title }),
    [showToast],
  )

  const info = useCallback(
    (message: string, title?: string) =>
      showToast(message, { variant: 'info', title }),
    [showToast],
  )

  const warning = useCallback(
    (message: string, title?: string) =>
      showToast(message, { variant: 'warning', title }),
    [showToast],
  )

  const error = useCallback(
    (message: string, title?: string) =>
      showToast(message, { variant: 'error', title }),
    [showToast],
  )

  const value = useMemo(
    () => ({ showToast, success, info, warning, error, dismiss }),
    [showToast, success, info, warning, error, dismiss],
  )

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="ui-toast-viewport"
        aria-live="polite"
        aria-relevant="additions removals"
      >
        {visibleToasts.map((item) => (
          <Toast key={item.id} toast={item} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext)
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider')
  }
  return ctx
}
