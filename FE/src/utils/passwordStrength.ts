export interface PasswordRuleResult {
  key: string
  label: string
  passed: boolean
}

export interface PasswordStrengthResult {
  score: number
  level: 'weak' | 'medium' | 'strong'
  label: string
  barColor: string
  textColor: string
  widthPercent: number
  rules: PasswordRuleResult[]
  isValid: boolean
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const rules: PasswordRuleResult[] = [
    {
      key: 'minLength',
      label: 'Ít nhất 8 ký tự',
      passed: password.length >= 8,
    },
    {
      key: 'uppercase',
      label: 'Có ít nhất 1 chữ in hoa (A-Z)',
      passed: /[A-Z]/.test(password),
    },
    {
      key: 'lowercase',
      label: 'Có ít nhất 1 chữ in thường (a-z)',
      passed: /[a-z]/.test(password),
    },
    {
      key: 'digit',
      label: 'Có ít nhất 1 chữ số (0-9)',
      passed: /[0-9]/.test(password),
    },
    {
      key: 'special',
      label: 'Có ít nhất 1 ký tự đặc biệt (!@#$...)',
      passed: /[^A-Za-z0-9]/.test(password),
    },
  ]

  const score = rules.filter((r) => r.passed).length

  if (score <= 2) {
    return {
      score,
      level: 'weak',
      label: 'Độ mạnh: Yếu',
      barColor: '#ef4444',
      textColor: '#ef4444',
      widthPercent: 33,
      rules,
      isValid: false,
    }
  }

  if (score === 3 || score === 4) {
    return {
      score,
      level: 'medium',
      label: 'Độ mạnh: Trung bình',
      barColor: '#eab308',
      textColor: '#ca8a04',
      widthPercent: 66,
      rules,
      isValid: false,
    }
  }

  return {
    score,
    level: 'strong',
    label: 'Độ mạnh: Mạnh',
    barColor: '#22c55e',
    textColor: '#16a34a',
    widthPercent: 100,
    rules,
    isValid: true,
  }
}

export function isStrongPassword(password: string): boolean {
  return evaluatePasswordStrength(password).isValid
}
