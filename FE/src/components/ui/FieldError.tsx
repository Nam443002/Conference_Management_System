import React from 'react'
import { AlertCircle } from 'lucide-react'

interface FieldErrorProps {
  id?: string
  error?: string | null
  className?: string
}

export const FieldError: React.FC<FieldErrorProps> = ({
  id,
  error,
  className = '',
}) => {
  if (!error) return null

  return (
    <p id={id} role="alert" className={`field-error-text ${className}`.trim()}>
      <AlertCircle size={13} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
      <span>{error}</span>
    </p>
  )
}
