import React, { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'

export interface PasswordInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  wrapperClassName?: string
  leftIcon?: React.ReactNode
  showLabel?: string
  hideLabel?: string
  hiddenPlaceholder?: string
  visiblePlaceholder?: string
}

export const PasswordInput = React.forwardRef<HTMLInputElement, PasswordInputProps>(
  (
    {
      wrapperClassName = '',
      leftIcon,
      className = '',
      showLabel = 'Hiện mật khẩu',
      hideLabel = 'Ẩn mật khẩu',
      hiddenPlaceholder = '••••••••',
      visiblePlaceholder = 'Abc@1234',
      placeholder,
      disabled,
      ...props
    },
    ref,
  ) => {
    const [showPassword, setShowPassword] = useState(false)
    const resolvedPlaceholder = showPassword
      ? visiblePlaceholder
      : (placeholder ?? hiddenPlaceholder)

    return (
      <div className={`password-input-wrap ${wrapperClassName}`.trim()}>
        {leftIcon}
        <input
          ref={ref}
          {...props}
          disabled={disabled}
          placeholder={resolvedPlaceholder}
          type={showPassword ? 'text' : 'password'}
          className={`password-input-control ${className}`.trim()}
        />
        <button
          type="button"
          disabled={disabled}
          aria-label={showPassword ? hideLabel : showLabel}
          aria-pressed={showPassword}
          onClick={() => setShowPassword((prev) => !prev)}
          className="password-toggle-btn"
        >
          {showPassword ? (
            <EyeOff size={16} aria-hidden="true" />
          ) : (
            <Eye size={16} aria-hidden="true" />
          )}
        </button>
      </div>
    )
  },
)

PasswordInput.displayName = 'PasswordInput'
