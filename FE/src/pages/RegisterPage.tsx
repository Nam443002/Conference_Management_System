import React, { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import {
  Lock,
  Mail,
  ArrowRight,
  User,
  Building2,
  Sparkles,
  CheckCircle2,
  Eye,
  EyeOff,
} from 'lucide-react'
import { BrandLogo } from '../components/BrandLogo'
import { PasswordStrengthIndicator } from '../components/PasswordStrengthIndicator'
import { CountrySelect } from '../components/CountrySelect'
import { isStrongPassword } from '../utils/passwordStrength'
import { authApi } from '../api/authApi'
import { useToast } from '../components/ui/ToastProvider'
import { getApiErrorMessage } from '../types/apiResponse'

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate()
  const toast = useToast()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [organization, setOrganization] = useState('')
  const [country, setCountry] = useState('Vietnam')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [acceptTerms, setAcceptTerms] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!organization.trim()) {
      setError('Vui lòng nhập đơn vị / cơ quan công tác.')
      return
    }

    if (!country.trim()) {
      setError('Vui lòng nhập quốc gia / khu vực.')
      return
    }

    if (!isStrongPassword(password)) {
      setError(
        'Mật khẩu phải có ít nhất 8 ký tự, bao gồm chữ in hoa, chữ in thường, chữ số và ký tự đặc biệt.',
      )
      return
    }

    if (password !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp.')
      return
    }

    if (!acceptTerms) {
      setError('Bạn phải đồng ý điều khoản sử dụng để tiếp tục.')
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
      setError(getApiErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-wrapper">
      <div className="auth-split-shell auth-split-shell--register">
        {/* Left Branding Panel */}
        <section className="auth-brand-panel" aria-label="Giới thiệu ConferenceAI">
          <div className="auth-panel-top">
            <div className="auth-panel-pill">
              <Sparkles size={14} />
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
                <div className="auth-highlight-icon">
                  <CheckCircle2 size={14} />
                </div>
                <span>Nộp bài trực tiếp vào các hội thảo đang mở nhận bản thảo.</span>
              </div>
              <div className="auth-highlight-item">
                <div className="auth-highlight-icon">
                  <CheckCircle2 size={14} />
                </div>
                <span>Xác minh tài khoản an toàn qua mã OTP 6 chữ số gửi về email.</span>
              </div>
              <div className="auth-highlight-item">
                <div className="auth-highlight-icon">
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
          <div className="auth-card">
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

            {error && <div className="auth-alert-error" role="alert">{error}</div>}

            <form onSubmit={handleSubmit} className="auth-form-body">
              <div className="auth-form-grid-2">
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
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="VD: TS. Nguyễn Văn A"
                      className="auth-text-input"
                    />
                  </div>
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
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@university.edu.vn"
                      className="auth-text-input"
                    />
                  </div>
                </div>
              </div>

              <div className="auth-form-grid-2">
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
                      value={organization}
                      onChange={(e) => setOrganization(e.target.value)}
                      placeholder="VD: ĐH Bách khoa Hà Nội"
                      className="auth-text-input"
                    />
                  </div>
                </div>

                {/* Country */}
                <div className="auth-form-group">
                  <label className="auth-form-label" htmlFor="reg-country-input">
                    Quốc gia / Khu vực *
                  </label>
                  <CountrySelect
                    id="reg-country-input"
                    value={country}
                    onChange={setCountry}
                    variant="auth"
                    required
                  />
                </div>
              </div>

              <div className="auth-form-grid-2">
                {/* Password */}
                <div className="auth-form-group">
                  <label className="auth-form-label" htmlFor="reg-pw-input">
                    Mật khẩu *
                  </label>
                  <div className="auth-input-wrapper">
                    <Lock size={16} className="auth-field-icon" aria-hidden="true" />
                    <input
                      id="reg-pw-input"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Tối thiểu 8 ký tự"
                      className="auth-text-input"
                      style={{ paddingRight: '40px' }}
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      onClick={() => setShowPassword((prev) => !prev)}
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
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                {/* Confirm Password */}
                <div className="auth-form-group">
                  <label className="auth-form-label" htmlFor="reg-confirm-pw-input">
                    Xác nhận mật khẩu *
                  </label>
                  <div className="auth-input-wrapper">
                    <Lock size={16} className="auth-field-icon" aria-hidden="true" />
                    <input
                      id="reg-confirm-pw-input"
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Nhập lại mật khẩu"
                      className="auth-text-input"
                      style={{ paddingRight: '40px' }}
                    />
                    <button
                      type="button"
                      aria-label={showConfirmPassword ? 'Ẩn xác nhận mật khẩu' : 'Hiện xác nhận mật khẩu'}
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
              </div>

              <PasswordStrengthIndicator password={password} />

              {/* Terms */}
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '12.5px',
                  color: '#475569',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={acceptTerms}
                  onChange={(e) => setAcceptTerms(e.target.checked)}
                  style={{ width: '16px', height: '16px', accentColor: '#2563EB' }}
                />
                <span>Tôi đồng ý với điều khoản sử dụng và quy chuẩn học thuật ConferenceAI</span>
              </label>

              {/* Submit */}
              <button type="submit" disabled={loading} className="auth-btn-primary">
                <span>{loading ? 'Đang tạo tài khoản...' : 'Hoàn tất đăng ký'}</span>
                <ArrowRight size={16} />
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
