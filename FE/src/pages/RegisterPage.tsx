import React, { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import {
  AlertCircle,
  Lock,
  Mail,
  ArrowRight,
  User,
  Building2,
  Sparkles,
  CheckCircle2,
} from 'lucide-react'
import { BrandLogo } from '../components/BrandLogo'
import { PasswordInput } from '../components/ui/PasswordInput'
import { FieldError } from '../components/ui/FieldError'
import { PasswordStrengthIndicator } from '../components/PasswordStrengthIndicator'
import { CountrySelect } from '../components/CountrySelect'
import { authApi } from '../api/authApi'
import { useToast } from '../components/ui/ToastProvider'
import { getApiErrorMessage } from '../types/apiResponse'
import {
  BE_LIMITS,
  focusFirstErrorField,
  hasAnyError,
  mapServerValidationErrors,
  validateConfirmPassword,
  validateEmail,
  validateLength,
  validateRequired,
  validateStrongPassword,
} from '../utils/validation'

type RegisterFieldErrors = {
  fullName?: string | null
  email?: string | null
  organization?: string | null
  country?: string | null
  password?: string | null
  confirmPassword?: string | null
  acceptTerms?: string | null
}

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate()
  const toast = useToast()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [organization, setOrganization] = useState('')
  const [country, setCountry] = useState('Vietnam')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [acceptTerms, setAcceptTerms] = useState(true)
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({})
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const validateField = (
    field: keyof RegisterFieldErrors,
    overrideVal?: string | boolean,
  ): string | null => {
    switch (field) {
      case 'fullName': {
        const val = typeof overrideVal === 'string' ? overrideVal : fullName
        return (
          validateRequired(val, 'họ và tên') ??
          validateLength(val, 'Họ và tên', { max: BE_LIMITS.FULL_NAME_MAX })
        )
      }
      case 'email': {
        const val = typeof overrideVal === 'string' ? overrideVal : email
        return validateEmail(val, 'Email học thuật')
      }
      case 'organization': {
        const val = typeof overrideVal === 'string' ? overrideVal : organization
        return (
          validateRequired(val, 'đơn vị / cơ quan công tác') ??
          validateLength(val, 'Đơn vị công tác', { max: BE_LIMITS.ORGANIZATION_MAX })
        )
      }
      case 'country': {
        const val = typeof overrideVal === 'string' ? overrideVal : country
        return (
          validateRequired(val, 'quốc gia / khu vực') ??
          validateLength(val, 'Quốc gia', { max: BE_LIMITS.COUNTRY_MAX })
        )
      }
      case 'password': {
        const val = typeof overrideVal === 'string' ? overrideVal : password
        return validateStrongPassword(val)
      }
      case 'confirmPassword': {
        const val = typeof overrideVal === 'string' ? overrideVal : confirmPassword
        return validateConfirmPassword(password, val)
      }
      case 'acceptTerms': {
        const accepted = typeof overrideVal === 'boolean' ? overrideVal : acceptTerms
        return accepted ? null : 'Vui lòng đồng ý điều khoản sử dụng để tiếp tục.'
      }
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    const nextErrors: RegisterFieldErrors = {
      fullName: validateField('fullName'),
      email: validateField('email'),
      organization: validateField('organization'),
      country: validateField('country'),
      password: validateField('password'),
      confirmPassword: validateField('confirmPassword'),
      acceptTerms: validateField('acceptTerms'),
    }
    setFieldErrors(nextErrors)

    if (hasAnyError(nextErrors)) {
      focusFirstErrorField(nextErrors, [
        { field: 'fullName', id: 'fullname-input' },
        { field: 'email', id: 'reg-email-input' },
        { field: 'organization', id: 'reg-institution-input' },
        { field: 'country', id: 'reg-country-input' },
        { field: 'password', id: 'reg-pw-input' },
        { field: 'confirmPassword', id: 'reg-confirm-pw-input' },
        { field: 'acceptTerms', id: 'reg-terms-input' },
      ])
      return
    }

    setLoading(true)
    try {
      const response = await authApi.register({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        confirmPassword,
        organization: organization.trim(),
        country: country.trim(),
        acceptTerms,
      })
      toast.success(response.message)
      navigate(`/verify-email?email=${encodeURIComponent(email.trim())}`)
    } catch (err) {
      const serverErrors = mapServerValidationErrors(err)
      if (Object.keys(serverErrors).length > 0) {
        setFieldErrors((prev) => ({ ...prev, ...serverErrors }))
      }
      setError(getApiErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-wrapper">
      <div className="auth-split-shell">
        {/* Left Branding Panel */}
        <section className="auth-brand-panel" aria-label="Giới thiệu ConferenceAI">
          <div className="auth-panel-top">
            <div className="auth-panel-pill">
              <Sparkles size={14} aria-hidden="true" />
              <span>Cổng Tác giả &amp; Nghiên cứu</span>
            </div>
            <h2 className="auth-panel-title">
              Tham gia cộng đồng nghiên cứu khoa học ConferenceAI
            </h2>
            <p className="auth-panel-desc">
              Tạo tài khoản để nộp bản thảo khoa học, theo dõi tiến độ thẩm định và nhận phản hồi chi tiết từ hội đồng chuyên môn.
            </p>

            <div className="auth-highlights-list">
              <div className="auth-highlight-item">
                <div className="auth-highlight-icon" aria-hidden="true">
                  <CheckCircle2 size={14} />
                </div>
                <span>Nộp bài trực tiếp vào các hội thảo đang mở nhận bản thảo.</span>
              </div>
              <div className="auth-highlight-item">
                <div className="auth-highlight-icon" aria-hidden="true">
                  <CheckCircle2 size={14} />
                </div>
                <span>Xác minh tài khoản an toàn qua mã OTP 6 chữ số gửi về email.</span>
              </div>
              <div className="auth-highlight-item">
                <div className="auth-highlight-icon" aria-hidden="true">
                  <CheckCircle2 size={14} />
                </div>
                <span>Gửi yêu cầu tham gia hội đồng phản biện khoa học ngay trong hệ thống.</span>
              </div>
            </div>
          </div>

          <div className="auth-panel-footer">
            <span>ConferenceAI · Academic SaaS</span>
            <span>Đăng ký tài khoản Tác giả</span>
          </div>
        </section>

        {/* Right Form Panel */}
        <div className="auth-form-panel">
          <div className="auth-card" style={{ maxWidth: '460px' }}>
            {/* Brand Header */}
            <div className="auth-brand-header">
              <div className="auth-logo-row">
                <div className="auth-logo-badge" aria-hidden="true">
                  <BrandLogo size={22} />
                </div>
                <h1 className="auth-app-name">Đăng ký tài khoản</h1>
              </div>
              <p className="auth-app-tagline">
                Đăng ký tham gia nền tảng nghiên cứu và hội thảo ConferenceAI
              </p>
            </div>

            {error && (
              <div className="auth-alert-error" role="alert">
                <AlertCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="auth-form-body">
              {/* Full Name */}
              <div className="auth-form-group">
                <label className="auth-form-label" htmlFor="fullname-input">
                  Họ và tên *
                </label>
                <div className="auth-input-wrapper">
                  <User size={16} className="auth-field-icon" aria-hidden="true" />
                  <input
                    id="fullname-input"
                    type="text"
                    required
                    autoComplete="name"
                    maxLength={BE_LIMITS.FULL_NAME_MAX}
                    aria-invalid={Boolean(fieldErrors.fullName)}
                    aria-describedby={fieldErrors.fullName ? 'reg-fullname-error' : undefined}
                    value={fullName}
                    onChange={(e) => {
                      const val = e.target.value
                      setFullName(val)
                      if (fieldErrors.fullName) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          fullName: validateField('fullName', val),
                        }))
                      }
                    }}
                    onBlur={() =>
                      setFieldErrors((prev) => ({
                        ...prev,
                        fullName: validateField('fullName'),
                      }))
                    }
                    placeholder="VD: TS. Nguyễn Văn A"
                    className={`auth-text-input ${fieldErrors.fullName ? 'input-invalid' : ''}`.trim()}
                  />
                </div>
                <FieldError id="reg-fullname-error" error={fieldErrors.fullName} />
              </div>

              {/* Email */}
              <div className="auth-form-group">
                <label className="auth-form-label" htmlFor="reg-email-input">
                  Email học thuật *
                </label>
                <div className="auth-input-wrapper">
                  <Mail size={16} className="auth-field-icon" aria-hidden="true" />
                  <input
                    id="reg-email-input"
                    type="email"
                    required
                    autoComplete="email"
                    maxLength={BE_LIMITS.EMAIL_MAX}
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={fieldErrors.email ? 'reg-email-error' : undefined}
                    value={email}
                    onChange={(e) => {
                      const val = e.target.value
                      setEmail(val)
                      if (fieldErrors.email) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          email: validateField('email', val),
                        }))
                      }
                    }}
                    onBlur={() =>
                      setFieldErrors((prev) => ({
                        ...prev,
                        email: validateField('email'),
                      }))
                    }
                    placeholder="name@university.edu.vn"
                    className={`auth-text-input ${fieldErrors.email ? 'input-invalid' : ''}`.trim()}
                  />
                </div>
                <FieldError id="reg-email-error" error={fieldErrors.email} />
              </div>

              {/* Organization */}
              <div className="auth-form-group">
                <label className="auth-form-label" htmlFor="reg-institution-input">
                  Đơn vị / Cơ quan công tác *
                </label>
                <div className="auth-input-wrapper">
                  <Building2 size={16} className="auth-field-icon" aria-hidden="true" />
                  <input
                    id="reg-institution-input"
                    type="text"
                    required
                    autoComplete="organization"
                    maxLength={BE_LIMITS.ORGANIZATION_MAX}
                    aria-invalid={Boolean(fieldErrors.organization)}
                    aria-describedby={fieldErrors.organization ? 'reg-org-error' : undefined}
                    value={organization}
                    onChange={(e) => {
                      const val = e.target.value
                      setOrganization(val)
                      if (fieldErrors.organization) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          organization: validateField('organization', val),
                        }))
                      }
                    }}
                    onBlur={() =>
                      setFieldErrors((prev) => ({
                        ...prev,
                        organization: validateField('organization'),
                      }))
                    }
                    placeholder="VD: ĐH Bách khoa Hà Nội"
                    className={`auth-text-input ${fieldErrors.organization ? 'input-invalid' : ''}`.trim()}
                  />
                </div>
                <FieldError id="reg-org-error" error={fieldErrors.organization} />
              </div>

              {/* Country */}
              <div className="auth-form-group">
                <label className="auth-form-label" htmlFor="reg-country-input">
                  Quốc gia / Khu vực *
                </label>
                <CountrySelect
                  id="reg-country-input"
                  value={country}
                  onChange={(val) => {
                    setCountry(val)
                    if (fieldErrors.country) {
                      setFieldErrors((prev) => ({
                        ...prev,
                        country: validateField('country', val),
                      }))
                    }
                  }}
                  onBlur={() =>
                    setFieldErrors((prev) => ({
                      ...prev,
                      country: validateField('country'),
                    }))
                  }
                  hasError={Boolean(fieldErrors.country)}
                  ariaDescribedBy={fieldErrors.country ? 'reg-country-error' : undefined}
                  variant="auth"
                  required
                />
                <FieldError id="reg-country-error" error={fieldErrors.country} />
              </div>

              {/* Password */}
              <div className="auth-form-group">
                <label className="auth-form-label" htmlFor="reg-pw-input">
                  Mật khẩu *
                </label>
                <PasswordInput
                  id="reg-pw-input"
                  required
                  autoComplete="new-password"
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={fieldErrors.password ? 'reg-pw-error' : undefined}
                  value={password}
                  onChange={(e) => {
                    const val = e.target.value
                    setPassword(val)
                    setFieldErrors((prev) => ({
                      ...prev,
                      password: prev.password ? validateField('password', val) : prev.password,
                      confirmPassword:
                        prev.confirmPassword || confirmPassword.length > 0
                          ? validateConfirmPassword(val, confirmPassword)
                          : prev.confirmPassword,
                    }))
                  }}
                  onBlur={() =>
                    setFieldErrors((prev) => ({
                      ...prev,
                      password: validateField('password'),
                    }))
                  }
                  className={`auth-text-input ${fieldErrors.password ? 'input-invalid' : ''}`.trim()}
                  leftIcon={<Lock size={16} className="auth-field-icon" aria-hidden="true" />}
                />
                <FieldError id="reg-pw-error" error={fieldErrors.password} />
                <PasswordStrengthIndicator password={password} />
              </div>

              {/* Confirm Password */}
              <div className="auth-form-group">
                <label className="auth-form-label" htmlFor="reg-confirm-pw-input">
                  Xác nhận mật khẩu *
                </label>
                <PasswordInput
                  id="reg-confirm-pw-input"
                  required
                  autoComplete="new-password"
                  aria-invalid={Boolean(fieldErrors.confirmPassword)}
                  aria-describedby={fieldErrors.confirmPassword ? 'reg-confirm-pw-error' : undefined}
                  value={confirmPassword}
                  onChange={(e) => {
                    const val = e.target.value
                    setConfirmPassword(val)
                    if (fieldErrors.confirmPassword || val.length > 0) {
                      setFieldErrors((prev) => ({
                        ...prev,
                        confirmPassword: validateField('confirmPassword', val),
                      }))
                    }
                  }}
                  onBlur={() =>
                    setFieldErrors((prev) => ({
                      ...prev,
                      confirmPassword: validateField('confirmPassword'),
                    }))
                  }
                  className={`auth-text-input ${fieldErrors.confirmPassword ? 'input-invalid' : ''}`.trim()}
                  showLabel="Hiện xác nhận mật khẩu"
                  hideLabel="Ẩn xác nhận mật khẩu"
                  leftIcon={<Lock size={16} className="auth-field-icon" aria-hidden="true" />}
                />
                <FieldError id="reg-confirm-pw-error" error={fieldErrors.confirmPassword} />
              </div>

              {/* Terms */}
              <div>
                <label className="auth-terms-label">
                  <input
                    id="reg-terms-input"
                    type="checkbox"
                    checked={acceptTerms}
                    aria-invalid={Boolean(fieldErrors.acceptTerms)}
                    aria-describedby={fieldErrors.acceptTerms ? 'reg-terms-error' : undefined}
                    onChange={(e) => {
                      const next = e.target.checked
                      setAcceptTerms(next)
                      setFieldErrors((prev) => ({
                        ...prev,
                        acceptTerms: validateField('acceptTerms', next),
                      }))
                    }}
                    className="auth-terms-checkbox"
                  />
                  <span>Tôi đồng ý với điều khoản sử dụng và quy chuẩn học thuật ConferenceAI</span>
                </label>
                <FieldError id="reg-terms-error" error={fieldErrors.acceptTerms} />
              </div>

              {/* Submit */}
              <button type="submit" disabled={loading} className="auth-btn-primary">
                <span>{loading ? 'Đang tạo tài khoản...' : 'Hoàn tất đăng ký'}</span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            </form>

            {/* Back to Login */}
            <div className="auth-bottom-switch">
              <span>Đã có tài khoản? </span>
              <Link to="/login" className="auth-link-bold">
                Đăng nhập ngay
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
