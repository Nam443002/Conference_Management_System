import React, { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Lock, Mail, ArrowRight, User, Building2 } from 'lucide-react'
import { BrandLogo } from '../components/BrandLogo'
import { authApi } from '../api/authApi'
import { useAuth } from '../contexts/AuthContext'

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate()
  const { login } = useAuth()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [institution, setInstitution] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (password !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp.')
      return
    }

    if (password.length < 6) {
      setError('Mật khẩu tối thiểu 6 ký tự.')
      return
    }

    setLoading(true)
    try {
      const response = await authApi.register({
        fullName,
        email,
        password,
        confirmPassword,
        role: 'Author',
        institution: institution || undefined,
      })
      login(response.user, response.accessToken)
      navigate('/')
    } catch {
      setError('Đăng ký thất bại. Vui lòng thử lại.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-wrapper">
      <div className="auth-card" style={{ maxWidth: '480px' }}>
        {/* Brand Header */}
        <div className="auth-brand-header">
          <div className="auth-logo-badge" aria-hidden="true">
            <BrandLogo size={24} />
          </div>
          <h1 className="auth-app-name">Đăng ký tài khoản</h1>
          <p className="auth-app-tagline">
            Đăng ký tham gia nền tảng nghiên cứu và hội thảo ConferenceAI
          </p>
        </div>

        {error && <div className="auth-alert-error" role="alert">{error}</div>}

        <form onSubmit={handleSubmit} className="auth-form-body">
          {/* Full Name */}
          <div className="auth-form-group">
            <label className="auth-form-label" htmlFor="fullname-input">
              Họ và tên
            </label>
            <div className="auth-input-wrapper">
              <User size={16} className="auth-field-icon" aria-hidden="true" />
              <input
                id="fullname-input"
                type="text"
                required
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
              Email học thuật
            </label>
            <div className="auth-input-wrapper">
              <Mail size={16} className="auth-field-icon" aria-hidden="true" />
              <input
                id="reg-email-input"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@university.edu.vn"
                className="auth-text-input"
              />
            </div>
          </div>

          {/* Institution */}
          <div className="auth-form-group">
            <label className="auth-form-label" htmlFor="reg-institution-input">
              Đơn vị / Cơ quan công tác
            </label>
            <div className="auth-input-wrapper">
              <Building2 size={16} className="auth-field-icon" aria-hidden="true" />
              <input
                id="reg-institution-input"
                type="text"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder="VD: ĐH Bách khoa Hà Nội"
                className="auth-text-input"
              />
            </div>
          </div>

          {/* Password */}
          <div className="auth-form-group">
            <label className="auth-form-label" htmlFor="reg-pw-input">
              Mật khẩu
            </label>
            <div className="auth-input-wrapper">
              <Lock size={16} className="auth-field-icon" aria-hidden="true" />
              <input
                id="reg-pw-input"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Tối thiểu 6 ký tự"
                className="auth-text-input"
              />
            </div>
          </div>

          {/* Confirm Password */}
          <div className="auth-form-group">
            <label className="auth-form-label" htmlFor="reg-confirm-pw-input">
              Xác nhận mật khẩu
            </label>
            <div className="auth-input-wrapper">
              <Lock size={16} className="auth-field-icon" aria-hidden="true" />
              <input
                id="reg-confirm-pw-input"
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Nhập lại mật khẩu"
                className="auth-text-input"
              />
            </div>
          </div>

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
  )
}
