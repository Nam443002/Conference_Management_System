import React, { useRef, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import {
  AlertCircle,
  Lock,
  Mail,
  ArrowRight,
  ShieldCheck,
  UserCheck,
  GraduationCap,
  Info,
  Sparkles,
  CheckCircle2,
} from 'lucide-react'
import { BrandLogo } from '../components/BrandLogo'
import { PasswordInput } from '../components/ui/PasswordInput'
import { FieldError } from '../components/ui/FieldError'
import { authApi } from '../api/authApi'
import { useAuth } from '../contexts/AuthContext'
import { getApiErrorMessage } from '../types/apiResponse'
import {
  focusFirstErrorField,
  hasAnyError,
  mapServerValidationErrors,
  validateEmail,
  validateRequired,
} from '../utils/validation'
import type { UserRole } from '../types/auth'

type LoginFieldErrors = {
  email?: string | null
  password?: string | null
}

export const LoginPage: React.FC = () => {
  const navigate = useNavigate()
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({})
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [needsVerification, setNeedsVerification] = useState(false)
  const [devNotice, setDevNotice] = useState<string | null>(null)
  const passwordInputRef = useRef<HTMLInputElement>(null)

  const validateLoginField = (field: keyof LoginFieldErrors, value: string): string | null => {
    if (field === 'email') return validateEmail(value)
    return validateRequired(value, 'mật khẩu')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setNeedsVerification(false)

    const nextErrors: LoginFieldErrors = {
      email: validateLoginField('email', email),
      password: validateLoginField('password', password),
    }
    setFieldErrors(nextErrors)
    if (hasAnyError(nextErrors)) {
      focusFirstErrorField(nextErrors, [
        { field: 'email', id: 'email-input' },
        { field: 'password', id: 'password-input' },
      ])
      return
    }

    setLoading(true)
    try {
      const response = await authApi.login({ email: email.trim(), password })
      login(response.user, response.accessToken)
      navigate('/')
    } catch (err) {
      const serverFieldErrors = mapServerValidationErrors(err)
      if (Object.keys(serverFieldErrors).length > 0) {
        setFieldErrors((prev) => ({ ...prev, ...serverFieldErrors }))
      }
      const message = getApiErrorMessage(err)
      setError(message)
      if (message.toLowerCase().includes('chưa xác minh email')) {
        setNeedsVerification(true)
      }
    } finally {
      setLoading(false)
    }
  }

  const handleQuickLogin = (selectedRole: UserRole) => {
    setError(null)
    setFieldErrors((prev) => ({ ...prev, email: null }))
    setNeedsVerification(false)
    const defaultEmail =
      selectedRole === 'Administrator'
        ? 'admin@conference.ai'
        : selectedRole === 'Organizer'
        ? 'organizer@conference.ai'
        : selectedRole === 'Reviewer'
        ? 'reviewer@conference.ai'
        : 'author@conference.ai'

    setEmail(defaultEmail)
    setPassword('')
    setDevNotice(`Đã chọn tài khoản mẫu (${defaultEmail}). Vui lòng nhập mật khẩu để đăng nhập.`)
    passwordInputRef.current?.focus()
  }

  return (
    <div className="auth-wrapper auth-wrapper--login">
      {/* Decorative Enterprise SaaS & AI Background Layers */}
      <div className="auth-login-bg" aria-hidden="true">
        <span className="auth-bg-glow auth-bg-glow--blue" />
        <span className="auth-bg-glow auth-bg-glow--violet" />
        <span className="auth-bg-glow auth-bg-glow--navy" />
        <span className="auth-bg-shape auth-bg-shape--ring-tr" />
        <span className="auth-bg-shape auth-bg-shape--ring-bl" />
        <span className="auth-bg-shape auth-bg-shape--tile" />
      </div>

      <div className="auth-split-shell">
        {/* Left Branding Panel */}
        <section className="auth-brand-panel" aria-label="Giới thiệu ConferenceAI">
          <div className="auth-panel-top">
            <div className="auth-panel-pill">
              <Sparkles size={14} aria-hidden="true" />
              <span>Academic Conference Platform</span>
            </div>
            <h2 className="auth-panel-title">
              Nền tảng quản lý hội thảo khoa học chuẩn Enterprise
            </h2>
            <p className="auth-panel-desc">
              Điều phối quy trình nộp bài, phản biện giấu tên và hỗ trợ phân tích tài liệu nghiên cứu bằng AI trên một không gian thống nhất.
            </p>

            <div className="auth-highlights-list">
              <div className="auth-highlight-item">
                <div className="auth-highlight-icon" aria-hidden="true">
                  <CheckCircle2 size={14} />
                </div>
                <span>Quy trình phản biện khoa học Double-blind minh bạch và bảo mật.</span>
              </div>
              <div className="auth-highlight-item">
                <div className="auth-highlight-icon" aria-hidden="true">
                  <CheckCircle2 size={14} />
                </div>
                <span>Trợ lý AI Ollama local hỗ trợ tóm tắt và trích xuất nội dung PDF.</span>
              </div>
              <div className="auth-highlight-item">
                <div className="auth-highlight-icon" aria-hidden="true">
                  <CheckCircle2 size={14} />
                </div>
                <span>Không gian làm việc chuyên biệt cho Quản trị viên, Ban tổ chức, Phản biện viên và Tác giả.</span>
              </div>
            </div>
          </div>

          <div className="auth-panel-footer">
            <span>ConferenceAI · Academic SaaS</span>
            <span>Bảo mật &amp; Phân quyền JWT</span>
          </div>
        </section>

        {/* Right Form Panel */}
        <div className="auth-form-panel">
          <div className="auth-card">
            {/* Brand Header */}
            <div className="auth-brand-header">
              <div className="auth-logo-row">
                <div className="auth-logo-badge" aria-hidden="true">
                  <BrandLogo size={22} />
                </div>
                <div>
                  <h1 className="auth-app-name">Đăng nhập ConferenceAI</h1>
                </div>
              </div>
              <p className="auth-app-tagline">
                Hệ thống quản lý hội thảo và nộp bài nghiên cứu khoa học
              </p>
            </div>

            {error && (
              <div className="auth-alert-error" role="alert">
                <AlertCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div>
                  <div>{error}</div>
                  {needsVerification && email && (
                    <div className="mt-1">
                      <Link
                        to={`/verify-email?email=${encodeURIComponent(email)}`}
                        className="auth-link-bold"
                      >
                        Xác minh email ngay →
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            )}

            {devNotice && (
              <div className="auth-info-banner" role="status">
                <Info size={16} className="icon-primary" aria-hidden="true" style={{ marginTop: '1px' }} />
                <span>{devNotice}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="auth-form-body">
              {/* Email */}
              <div className="auth-form-group">
                <label className="auth-form-label" htmlFor="email-input">
                  Email học thuật
                </label>
                <div className="auth-input-wrapper">
                  <Mail size={16} className="auth-field-icon" aria-hidden="true" />
                  <input
                    id="email-input"
                    type="email"
                    required
                    autoComplete="email"
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
                    value={email}
                    onChange={(e) => {
                      const val = e.target.value
                      setEmail(val)
                      if (fieldErrors.email) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          email: validateLoginField('email', val),
                        }))
                      }
                    }}
                    onBlur={() =>
                      setFieldErrors((prev) => ({
                        ...prev,
                        email: validateLoginField('email', email),
                      }))
                    }
                    placeholder="name@conference.ai"
                    className={`auth-text-input ${fieldErrors.email ? 'input-invalid' : ''}`.trim()}
                  />
                </div>
                <FieldError id="login-email-error" error={fieldErrors.email} />
              </div>

              {/* Password */}
              <div className="auth-form-group">
                <div className="auth-label-between">
                  <label className="auth-form-label" htmlFor="password-input">
                    Mật khẩu
                  </label>
                  <Link to="/forgot-password" className="auth-link-subtle">
                    Quên mật khẩu?
                  </Link>
                </div>
                <PasswordInput
                  ref={passwordInputRef}
                  id="password-input"
                  required
                  autoComplete="current-password"
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
                  value={password}
                  onChange={(e) => {
                    const val = e.target.value
                    setPassword(val)
                    if (fieldErrors.password) {
                      setFieldErrors((prev) => ({
                        ...prev,
                        password: validateLoginField('password', val),
                      }))
                    }
                  }}
                  onBlur={() =>
                    setFieldErrors((prev) => ({
                      ...prev,
                      password: validateLoginField('password', password),
                    }))
                  }
                  className={`auth-text-input ${fieldErrors.password ? 'input-invalid' : ''}`.trim()}
                  leftIcon={<Lock size={16} className="auth-field-icon" aria-hidden="true" />}
                />
                <FieldError id="login-password-error" error={fieldErrors.password} />
              </div>

              {/* Submit button */}
              <button type="submit" disabled={loading} className="auth-btn-primary">
                <span>{loading ? 'Đang xác thực...' : 'Đăng nhập vào hệ thống'}</span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            </form>

            {/* Quick Dev Seeded Account Email Filler (DEV only, no hardcoded secret) */}
            {import.meta.env.DEV && (
              <div className="auth-quick-section">
                <p className="auth-quick-label">Điền nhanh email mẫu (Dev):</p>
                <div className="auth-quick-row">
                  <button
                    type="button"
                    onClick={() => handleQuickLogin('Administrator')}
                    className="auth-quick-btn admin"
                    disabled={loading}
                    title="Điền email Quản trị hệ thống (admin@conference.ai)"
                  >
                    <ShieldCheck size={14} aria-hidden="true" />
                    <span>Admin</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickLogin('Organizer')}
                    className="auth-quick-btn organizer"
                    disabled={loading}
                    title="Điền email Ban tổ chức (organizer@conference.ai)"
                  >
                    <UserCheck size={14} aria-hidden="true" />
                    <span>BTC</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickLogin('Author')}
                    className="auth-quick-btn author"
                    disabled={loading}
                    title="Điền email Người dùng (author@conference.ai)"
                  >
                    <GraduationCap size={14} aria-hidden="true" />
                    <span>Người dùng</span>
                  </button>
                </div>
              </div>
            )}

            {/* Register link */}
            <div className="auth-bottom-switch">
              <span>Chưa có tài khoản? </span>
              <Link to="/register" className="auth-link-bold">
                Đăng ký tài khoản mới
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
