import React from 'react'
import { CheckCircle2, Circle } from 'lucide-react'
import { evaluatePasswordStrength } from '../utils/passwordStrength'

interface PasswordStrengthIndicatorProps {
  password: string
}

export const PasswordStrengthIndicator: React.FC<PasswordStrengthIndicatorProps> = ({
  password,
}) => {
  const result = evaluatePasswordStrength(password)

  return (
    <div className="pw-strength-box">
      {password.length > 0 && (
        <div style={{ marginBottom: '8px' }}>
          <div className="pw-strength-header">
            <span style={{ color: result.textColor }}>{result.label}</span>
            <span className="pw-strength-count">{result.score}/5 tiêu chí</span>
          </div>
          <div className="pw-strength-track">
            <div
              className="pw-strength-fill"
              style={{
                width: `${result.widthPercent}%`,
                backgroundColor: result.barColor,
              }}
            />
          </div>
        </div>
      )}

      <ul className="pw-strength-list">
        {result.rules.map((rule) => (
          <li
            key={rule.key}
            className={`pw-strength-item ${rule.passed ? 'pw-strength-item--passed' : ''}`}
          >
            {rule.passed ? (
              <CheckCircle2 size={14} aria-hidden="true" style={{ flexShrink: 0 }} />
            ) : (
              <Circle size={14} aria-hidden="true" style={{ flexShrink: 0 }} />
            )}
            <span>{rule.label}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
