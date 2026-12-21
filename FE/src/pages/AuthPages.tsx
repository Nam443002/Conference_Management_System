import React, { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, KeyRound, Lock, Mail, RefreshCw, ShieldCheck } from 'lucide-react'
import { BrandLogo } from '../components/BrandLogo'
import { PasswordStrengthIndicator } from '../components/PasswordStrengthIndicator'
import { isStrongPassword } from '../utils/passwordStrength'
import { authApi } from '../api/authApi'
import { useToast } from '../components/ui/ToastProvider'
import { getApiErrorMessage } from '../types/apiResponse'

export const VerifyEmailPage: React.FC = () => {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const toast = useToast()

  const [email, setEmail] = useState(searchParams.get('email') ?? '')
  const [verificationCode, setVerificationCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [resending, setResending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const res = await authApi.verifyEmail({
        email: email.trim(),
        verificationCode: verificationCode.trim(),
      })
      toast.success(res.message)
      navigate('/login')
    } catch (err) {
      setError(getApiErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  const handleResend = async () => {
    if (!email.trim()) {
      setError('Vui lòng nhập email để gửi lại mã xác minh.')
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
              <ShieldCheck size={14} />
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

            {error && <div className="auth-alert-error" role="alert">{error}</div>}

            <form onSubmit={handleVerify} className="auth-form-body">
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
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@university.edu.vn"
                    className="auth-text-input"
                  />
                </div>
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
                    required
                    maxLength={6}
                    value={verificationCode}
                    onChange={(e) => setVerificationCode(e.target.value)}
                    placeholder="123456"
                    className="auth-text-input font-mono-code"
                  />
                </div>
              </div>

              <button type="submit" disabled={loading} className="auth-btn-primary">
                <span>{loading ? 'Đang xác minh...' : 'Xác minh tài khoản'}</span>
                <ArrowRight size={16} />
              </button>

              <button
                type="button"
                disabled={resending}
                onClick={handleResend}
                className="btn btn-secondary"
                style={{ width: '100%' }}
              >
                <RefreshCw size={15} className={resending ? 'spin' : ''} />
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
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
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
              <KeyRound size={14} />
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

            {error && <div className="auth-alert-error" role="alert">{error}</div>}

            <form onSubmit={handleSubmit} className="auth-form-body">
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
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@university.edu.vn"
                    className="auth-text-input"
                  />
                </div>
              </div>

              <button type="submit" disabled={loading} className="auth-btn-primary">
                <span>{loading ? 'Đang gửi yêu cầu...' : 'Gửi mã đặt lại mật khẩu'}</span>
                <ArrowRight size={16} />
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
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!isStrongPassword(newPassword)) {
      setError(
        'Mật khẩu mới phải có ít nhất 8 ký tự, bao gồm chữ in hoa, chữ in thường, chữ số và ký tự đặc biệt.',
      )
      return
    }
    if (newPassword !== confirmNewPassword) {
      setError('Mật khẩu xác nhận không khớp.')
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
              <Lock size={14} />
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

            {error && <div className="auth-alert-error" role="alert">{error}</div>}

            <form onSubmit={handleSubmit} className="auth-form-body">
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
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@university.edu.vn"
                    className="auth-text-input"
                  />
                </div>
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
                    required
                    maxLength={6}
                    value={verificationCode}
                    onChange={(e) => setVerificationCode(e.target.value)}
                    placeholder="123456"
                    className="auth-text-input font-mono-code"
                  />
                </div>
              </div>

              <div className="auth-form-group">
                <label className="auth-form-label" htmlFor="reset-newpw-input">
                  Mật khẩu mới *
                </label>
                <div className="auth-input-wrapper">
                  <Lock size={16} className="auth-field-icon" aria-hidden="true" />
                  <input
                    id="reset-newpw-input"
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Tối thiểu 8 ký tự"
                    className="auth-text-input"
                    style={{ paddingRight: '40px' }}
                  />
                  <button
                    type="button"
                    aria-label={showNewPassword ? 'Ẩn mật khẩu mới' : 'Hiện mật khẩu mới'}
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    style={{
                      position: 'absolute',
                      right: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'transparent',
                      border: 'none',
                      padding: '4px',
                      cursor: 'pointer',
                      color: '#64748b',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                <PasswordStrengthIndicator password={newPassword} />
              </div>

              <div className="auth-form-group">
                <label className="auth-form-label" htmlFor="reset-confirmpw-input">
                  Xác nhận mật khẩu mới *
                </label>
                <div className="auth-input-wrapper">
                  <Lock size={16} className="auth-field-icon" aria-hidden="true" />
                  <input
                    id="reset-confirmpw-input"
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Nhập lại mật khẩu mới"
                    className="auth-text-input"
                    style={{ paddingRight: '40px' }}
                  />
                  <button
                    type="button"
                    aria-label={
                      showConfirmPassword
                        ? 'Ẩn xác nhận mật khẩu mới'
                        : 'Hiện xác nhận mật khẩu mới'
                    }
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    style={{
                      position: 'absolute',
                      right: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'transparent',
                      border: 'none',
                      padding: '4px',
                      cursor: 'pointer',
                      color: '#64748b',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <button type="submit" disabled={loading} className="auth-btn-primary">
                <span>{loading ? 'Đang cập nhật...' : 'Đặt lại mật khẩu'}</span>
                <ArrowRight size={16} />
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
