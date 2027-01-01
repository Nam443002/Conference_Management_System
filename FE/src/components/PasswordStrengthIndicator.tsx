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
    <div
      style={{
        marginTop: '8px',
        padding: '10px 12px',
        borderRadius: '3px',
        backgroundColor: 'var(--bg-subtle)',
        border: '1px solid var(--border-light)',
      }}
    >
      {password.length > 0 && (
        <div style={{ marginBottom: '8px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '5px',
              fontSize: '12px',
              fontWeight: 600,
            }}
          >
            <span style={{ color: result.textColor }}>{result.label}</span>
            <span style={{ color: 'var(--text-muted)', fontWeight: 500, fontFamily: 'var(--font-mono)', fontSize: '11px' }}>
              {result.score}/5 tiêu chí
            </span>
          </div>
          <div
            style={{
              width: '100%',
              height: '5px',
              borderRadius: '2px',
              backgroundColor: 'var(--border-strong)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${result.widthPercent}%`,
                height: '100%',
                borderRadius: '2px',
                backgroundColor: result.barColor,
                transition: 'width 0.2s ease, background-color 0.2s ease',
              }}
            />
          </div>
        </div>
      )}

      <ul
        style={{
          listStyle: 'none',
          margin: 0,
          padding: 0,
          display: 'flex',
          flexDirection: 'column',
          gap: '4px',
        }}
      >
        {result.rules.map((rule) => (
          <li
            key={rule.key}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '12px',
              color: rule.passed ? 'var(--primary)' : 'var(--text-muted)',
              fontWeight: rule.passed ? 500 : 400,
              transition: 'color 0.15s ease',
            }}
          >
            {rule.passed ? (
              <CheckCircle2 size={14} color="var(--primary)" style={{ flexShrink: 0 }} />
            ) : (
              <Circle size={14} color="var(--border-strong)" style={{ flexShrink: 0 }} />
            )}
            <span>{rule.label}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
