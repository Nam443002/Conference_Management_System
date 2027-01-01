import React, { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react'
import { BrandLogo } from '../components/BrandLogo'
import { PasswordInput } from '../components/ui/PasswordInput'
import { FieldError } from '../components/ui/FieldError'
import { PasswordStrengthIndicator } from '../components/PasswordStrengthIndicator'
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
  validateOtpCode,
  validateStrongPassword,
} from '../utils/validation'

export const VerifyEmailPage: React.FC = () => {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const toast = useToast()

  const [email, setEmail] = useState(searchParams.get('email') ?? '')
  const [verificationCode, setVerificationCode] = useState('')
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string | null
    verificationCode?: string | null
  }>({})
  const [loading, setLoading] = useState(false)
  const [resending, setResending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    const nextErrors = {
      email: validateEmail(email),
      verificationCode: validateOtpCode(verificationCode),
    }
    setFieldErrors(nextErrors)
    if (hasAnyError(nextErrors)) {
      focusFirstErrorField(nextErrors, [
        { field: 'email', id: 'verify-email-input' },
        { field: 'verificationCode', id: 'verify-code-input' },
      ])
      return
    }

    setLoading(true)
    try {
      const res = await authApi.verifyEmail({
        email: email.trim(),
        verificationCode: verificationCode.trim(),
      })
      toast.success(res.message)
      navigate('/login')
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

  const handleResend = async () => {
    const emailErr = validateEmail(email)
    if (emailErr) {
      setFieldErrors((prev) => ({ ...prev, email: emailErr }))
      focusFirstErrorField({ email: emailErr }, [{ field: 'email', id: 'verify-email-input' }])
      return
    }
    setError(null)
    setResending(true)
    try {
      const res = await authApi.resendVerification({ email: email.trim() })
      toast.success(res.message)
    } catch (err) {
      setError(getApiErrorMessage(err))
    } finally {
      setResending(false)
    }
  }

  return (
    <div className="auth-wrapper auth-wrapper--login">
      <div className="auth-split-shell">
        <section className="auth-brand-panel" aria-label="Xác minh tài khoản ConferenceAI">
          <div className="auth-panel-top">
            <div className="auth-panel-pill">
              <ShieldCheck size={14} aria-hidden="true" />
              <span>Xác thực Email Học thuật</span>
            </div>
            <h2 className="auth-panel-title">Kích hoạt tài khoản ConferenceAI</h2>
            <p className="auth-panel-desc">
              Nhập mã xác minh 6 chữ số đã được gửi tới email của bạn để hoàn tất kích hoạt tài khoản.
            </p>
          </div>
          <div className="auth-panel-footer">
            <span>ConferenceAI · Security</span>
            <span>Email Verification</span>
          </div>
        </section>

        <div className="auth-form-panel">
          <div className="auth-card">
            <div className="auth-brand-header">
              <div className="auth-logo-row">
                <div className="auth-logo-badge" aria-hidden="true">
                  <BrandLogo size={22} />
                </div>
                <h1 className="auth-app-name">Xác minh email</h1>
              </div>
              <p className="auth-app-tagline">
                Nhập địa chỉ email và mã OTP 6 chữ số từ hộp thư của bạn
              </p>
            </div>

            {error && (
              <div className="auth-alert-error" role="alert">
                <AlertCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleVerify} noValidate className="auth-form-body">
              <div className="auth-form-group">
                <label className="auth-form-label" htmlFor="verify-email-input">
                  Email tài khoản *
                </label>
                <div className="auth-input-wrapper">
                  <Mail size={16} className="auth-field-icon" aria-hidden="true" />
                  <input
                    id="verify-email-input"
                    type="email"
                    required
                    autoComplete="email"
                    maxLength={BE_LIMITS.EMAIL_MAX}
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={fieldErrors.email ? 'verify-email-error' : undefined}
                    value={email}
                    onChange={(e) => {
                      const val = e.target.value
                      setEmail(val)
                      if (fieldErrors.email) {
                        setFieldErrors((prev) => ({ ...prev, email: validateEmail(val) }))
                      }
                    }}
                    onBlur={() =>
                      setFieldErrors((prev) => ({ ...prev, email: validateEmail(email) }))
                    }
                    placeholder="name@university.edu.vn"
                    className={`auth-text-input ${fieldErrors.email ? 'input-invalid' : ''}`.trim()}
                  />
                </div>
                <FieldError id="verify-email-error" error={fieldErrors.email} />
              </div>

              <div className="auth-form-group">
                <label className="auth-form-label" htmlFor="verify-code-input">
                  Mã xác minh 6 chữ số *
                </label>
                <div className="auth-input-wrapper">
                  <KeyRound size={16} className="auth-field-icon" aria-hidden="true" />
                  <input
                    id="verify-code-input"
                    type="text"
                    inputMode="numeric"
                    required
                    maxLength={6}
                    aria-invalid={Boolean(fieldErrors.verificationCode)}
                    aria-describedby={
                      fieldErrors.verificationCode ? 'verify-code-error' : undefined
                    }
                    value={verificationCode}
                    onChange={(e) => {
                      const val = e.target.value
                      setVerificationCode(val)
                      if (fieldErrors.verificationCode) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          verificationCode: validateOtpCode(val),
                        }))
                      }
                    }}
                    onBlur={() =>
                      setFieldErrors((prev) => ({
                        ...prev,
                        verificationCode: validateOtpCode(verificationCode),
                      }))
                    }
                    placeholder="123456"
                    className={`auth-text-input font-mono-code ${fieldErrors.verificationCode ? 'input-invalid' : ''}`.trim()}
                  />
                </div>
                <FieldError id="verify-code-error" error={fieldErrors.verificationCode} />
              </div>

              <button type="submit" disabled={loading} className="auth-btn-primary">
                <span>{loading ? 'Đang xác minh...' : 'Xác minh tài khoản'}</span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>

              <button
                type="button"
                disabled={resending}
                onClick={handleResend}
                className="btn btn-secondary w-full"
              >
                <RefreshCw size={15} className={resending ? 'spin' : ''} aria-hidden="true" />
                <span>{resending ? 'Đang gửi lại mã...' : 'Gửi lại mã xác minh'}</span>
              </button>
            </form>

            <div className="auth-bottom-switch">
              <Link to="/login" className="auth-link-bold">
                ← Quay lại đăng nhập
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export const ForgotPasswordPage: React.FC = () => {
  const navigate = useNavigate()
  const toast = useToast()
  const [email, setEmail] = useState('')
  const [emailError, setEmailError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    const errMsg = validateEmail(email)
    setEmailError(errMsg)
    if (errMsg) {
      focusFirstErrorField({ email: errMsg }, [{ field: 'email', id: 'forgot-email-input' }])
      return
    }
    setLoading(true)
    try {
      const res = await authApi.forgotPassword({ email: email.trim() })
      toast.success(res.message)
      navigate(`/reset-password?email=${encodeURIComponent(email.trim())}`)
    } catch (err) {
      setError(getApiErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-wrapper auth-wrapper--login">
      <div className="auth-split-shell">
        <section className="auth-brand-panel" aria-label="Khôi phục mật khẩu ConferenceAI">
          <div className="auth-panel-top">
            <div className="auth-panel-pill">
              <KeyRound size={14} aria-hidden="true" />
              <span>Khôi phục Quyền truy cập</span>
            </div>
            <h2 className="auth-panel-title">Quên mật khẩu tài khoản?</h2>
            <p className="auth-panel-desc">
              Hệ thống sẽ gửi mã OTP đặt lại mật khẩu có hiệu lực trong 15 phút tới địa chỉ email đã đăng ký.
            </p>
          </div>
          <div className="auth-panel-footer">
            <span>ConferenceAI · Security</span>
            <span>Password Recovery</span>
          </div>
        </section>

        <div className="auth-form-panel">
          <div className="auth-card">
            <div className="auth-brand-header">
              <div className="auth-logo-row">
                <div className="auth-logo-badge" aria-hidden="true">
                  <BrandLogo size={22} />
                </div>
                <h1 className="auth-app-name">Quên mật khẩu</h1>
              </div>
              <p className="auth-app-tagline">
                Nhập email tài khoản để nhận mã xác thực đặt lại mật khẩu
              </p>
            </div>

            {error && (
              <div className="auth-alert-error" role="alert">
                <AlertCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="auth-form-body">
              <div className="auth-form-group">
                <label className="auth-form-label" htmlFor="forgot-email-input">
                  Email đã đăng ký *
                </label>
                <div className="auth-input-wrapper">
                  <Mail size={16} className="auth-field-icon" aria-hidden="true" />
                  <input
                    id="forgot-email-input"
                    type="email"
                    required
                    autoComplete="email"
                    maxLength={BE_LIMITS.EMAIL_MAX}
                    aria-invalid={Boolean(emailError)}
                    aria-describedby={emailError ? 'forgot-email-error' : undefined}
                    value={email}
                    onChange={(e) => {
                      const val = e.target.value
                      setEmail(val)
                      if (emailError) setEmailError(validateEmail(val))
                    }}
                    onBlur={() => setEmailError(validateEmail(email))}
                    placeholder="name@university.edu.vn"
                    className={`auth-text-input ${emailError ? 'input-invalid' : ''}`.trim()}
                  />
                </div>
                <FieldError id="forgot-email-error" error={emailError} />
              </div>

              <button type="submit" disabled={loading} className="auth-btn-primary">
                <span>{loading ? 'Đang gửi yêu cầu...' : 'Gửi mã đặt lại mật khẩu'}</span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            </form>

            <div className="auth-bottom-switch">
              <Link to="/login" className="auth-link-bold">
                ← Quay lại đăng nhập
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export const ResetPasswordPage: React.FC = () => {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const toast = useToast()

  const [email, setEmail] = useState(searchParams.get('email') ?? '')
  const [verificationCode, setVerificationCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string | null
    verificationCode?: string | null
    newPassword?: string | null
    confirmNewPassword?: string | null
  }>({})
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    const nextErrors = {
      email: validateEmail(email),
      verificationCode: validateOtpCode(verificationCode),
      newPassword: validateStrongPassword(newPassword),
      confirmNewPassword: validateConfirmPassword(newPassword, confirmNewPassword),
    }
    setFieldErrors(nextErrors)
    if (hasAnyError(nextErrors)) {
      focusFirstErrorField(nextErrors, [
        { field: 'email', id: 'reset-email-input' },
        { field: 'verificationCode', id: 'reset-code-input' },
        { field: 'newPassword', id: 'reset-newpw-input' },
        { field: 'confirmNewPassword', id: 'reset-confirmpw-input' },
      ])
      return
    }

    setLoading(true)
    try {
      const res = await authApi.resetPassword({
        email: email.trim(),
        verificationCode: verificationCode.trim(),
        newPassword,
        confirmNewPassword,
      })
      toast.success(res.message)
      navigate('/login')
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
    <div className="auth-wrapper auth-wrapper--login">
      <div className="auth-split-shell">
        <section className="auth-brand-panel" aria-label="Đặt lại mật khẩu ConferenceAI">
          <div className="auth-panel-top">
            <div className="auth-panel-pill">
              <Lock size={14} aria-hidden="true" />
              <span>Thiết lập Mật khẩu Mới</span>
            </div>
            <h2 className="auth-panel-title">Đặt lại mật khẩu an toàn</h2>
            <p className="auth-panel-desc">
              Nhập mã OTP được gửi tới email của bạn và thiết lập mật khẩu mới có độ dài tối thiểu 8 ký tự.
            </p>
          </div>
          <div className="auth-panel-footer">
            <span>ConferenceAI · Security</span>
            <span>Reset Password</span>
          </div>
        </section>

        <div className="auth-form-panel">
          <div className="auth-card">
            <div className="auth-brand-header">
              <div className="auth-logo-row">
                <div className="auth-logo-badge" aria-hidden="true">
                  <BrandLogo size={22} />
                </div>
                <h1 className="auth-app-name">Đặt lại mật khẩu</h1>
              </div>
              <p className="auth-app-tagline">
                Hoàn tất khôi phục quyền đăng nhập vào hệ thống
              </p>
            </div>

            {error && (
              <div className="auth-alert-error" role="alert">
                <AlertCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="auth-form-body">
              <div className="auth-form-group">
                <label className="auth-form-label" htmlFor="reset-email-input">
                  Email *
                </label>
                <div className="auth-input-wrapper">
                  <Mail size={16} className="auth-field-icon" aria-hidden="true" />
                  <input
                    id="reset-email-input"
                    type="email"
                    required
                    autoComplete="email"
                    maxLength={BE_LIMITS.EMAIL_MAX}
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={fieldErrors.email ? 'reset-email-error' : undefined}
                    value={email}
                    onChange={(e) => {
                      const val = e.target.value
                      setEmail(val)
                      if (fieldErrors.email) {
                        setFieldErrors((prev) => ({ ...prev, email: validateEmail(val) }))
                      }
                    }}
                    onBlur={() =>
                      setFieldErrors((prev) => ({ ...prev, email: validateEmail(email) }))
                    }
                    placeholder="name@university.edu.vn"
                    className={`auth-text-input ${fieldErrors.email ? 'input-invalid' : ''}`.trim()}
                  />
                </div>
                <FieldError id="reset-email-error" error={fieldErrors.email} />
              </div>

              <div className="auth-form-group">
                <label className="auth-form-label" htmlFor="reset-code-input">
                  Mã OTP *
                </label>
                <div className="auth-input-wrapper">
                  <KeyRound size={16} className="auth-field-icon" aria-hidden="true" />
                  <input
                    id="reset-code-input"
                    type="text"
                    inputMode="numeric"
                    required
                    maxLength={6}
                    aria-invalid={Boolean(fieldErrors.verificationCode)}
                    aria-describedby={
                      fieldErrors.verificationCode ? 'reset-code-error' : undefined
                    }
                    value={verificationCode}
                    onChange={(e) => {
                      const val = e.target.value
                      setVerificationCode(val)
                      if (fieldErrors.verificationCode) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          verificationCode: validateOtpCode(val),
                        }))
                      }
                    }}
                    onBlur={() =>
                      setFieldErrors((prev) => ({
                        ...prev,
                        verificationCode: validateOtpCode(verificationCode),
                      }))
                    }
                    placeholder="123456"
                    className={`auth-text-input font-mono-code ${fieldErrors.verificationCode ? 'input-invalid' : ''}`.trim()}
                  />
                </div>
                <FieldError id="reset-code-error" error={fieldErrors.verificationCode} />
              </div>

              <div className="auth-form-group">
                <label className="auth-form-label" htmlFor="reset-newpw-input">
                  Mật khẩu mới *
                </label>
                <PasswordInput
                  id="reset-newpw-input"
                  required
                  autoComplete="new-password"
                  aria-invalid={Boolean(fieldErrors.newPassword)}
                  aria-describedby={fieldErrors.newPassword ? 'reset-newpw-error' : undefined}
                  value={newPassword}
                  onChange={(e) => {
                    const val = e.target.value
                    setNewPassword(val)
                    setFieldErrors((prev) => ({
                      ...prev,
                      newPassword: prev.newPassword
                        ? validateStrongPassword(val)
                        : prev.newPassword,
                      confirmNewPassword:
                        prev.confirmNewPassword || confirmNewPassword.length > 0
                          ? validateConfirmPassword(val, confirmNewPassword)
                          : prev.confirmNewPassword,
                    }))
                  }}
                  onBlur={() =>
                    setFieldErrors((prev) => ({
                      ...prev,
                      newPassword: validateStrongPassword(newPassword),
                    }))
                  }
                  className={`auth-text-input ${fieldErrors.newPassword ? 'input-invalid' : ''}`.trim()}
                  showLabel="Hiện mật khẩu mới"
                  hideLabel="Ẩn mật khẩu mới"
                  leftIcon={<Lock size={16} className="auth-field-icon" aria-hidden="true" />}
                />
                <FieldError id="reset-newpw-error" error={fieldErrors.newPassword} />
                <PasswordStrengthIndicator password={newPassword} />
              </div>

              <div className="auth-form-group">
                <label className="auth-form-label" htmlFor="reset-confirmpw-input">
                  Xác nhận mật khẩu mới *
                </label>
                <PasswordInput
                  id="reset-confirmpw-input"
                  required
                  autoComplete="new-password"
                  aria-invalid={Boolean(fieldErrors.confirmNewPassword)}
                  aria-describedby={
                    fieldErrors.confirmNewPassword ? 'reset-confirmpw-error' : undefined
                  }
                  value={confirmNewPassword}
                  onChange={(e) => {
                    const val = e.target.value
                    setConfirmNewPassword(val)
                    if (fieldErrors.confirmNewPassword || val.length > 0) {
                      setFieldErrors((prev) => ({
                        ...prev,
                        confirmNewPassword: validateConfirmPassword(newPassword, val),
                      }))
                    }
                  }}
                  onBlur={() =>
                    setFieldErrors((prev) => ({
                      ...prev,
                      confirmNewPassword: validateConfirmPassword(newPassword, confirmNewPassword),
                    }))
                  }
                  className={`auth-text-input ${fieldErrors.confirmNewPassword ? 'input-invalid' : ''}`.trim()}
                  showLabel="Hiện xác nhận mật khẩu mới"
                  hideLabel="Ẩn xác nhận mật khẩu mới"
                  leftIcon={<Lock size={16} className="auth-field-icon" aria-hidden="true" />}
                />
                <FieldError id="reset-confirmpw-error" error={fieldErrors.confirmNewPassword} />
              </div>

              <button type="submit" disabled={loading} className="auth-btn-primary">
                <span>{loading ? 'Đang cập nhật...' : 'Đặt lại mật khẩu'}</span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            </form>

            <div className="auth-bottom-switch">
              <Link to="/login" className="auth-link-bold">
                ← Quay lại đăng nhập
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
