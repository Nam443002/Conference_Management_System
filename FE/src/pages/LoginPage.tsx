import React, { useRef, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import {
  Lock,
  Mail,
  ArrowRight,
  Eye,
  EyeOff,
  Moon,
  Sun,
} from 'lucide-react'
import { BrandLogo } from '../components/BrandLogo'
import { authApi } from '../api/authApi'
import { useAuth } from '../contexts/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { getApiErrorMessage } from '../types/apiResponse'
import type { UserRole } from '../types/auth'

export const LoginPage: React.FC = () => {
  const navigate = useNavigate()
  const { login } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [needsVerification, setNeedsVerification] = useState(false)
  const [devNotice, setDevNotice] = useState<string | null>(null)
  const passwordInputRef = useRef<HTMLInputElement>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setNeedsVerification(false)
    try {
      const response = await authApi.login({ email, password })
      login(response.user, response.accessToken)
      navigate('/')
    } catch (err) {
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
      <div className="auth-split-shell">
        {/* Left Swiss Graph-Grid Editorial Panel */}
        <section className="auth-brand-panel" aria-label="Giới thiệu ConferenceAI">
          <div className="auth-panel-top">
            <div className="swiss-login-edition">CONFERENCEAI · ACADEMIC PRESS EDITION</div>
            <h2 className="auth-panel-title">
              Nền tảng quản lý hội thảo khoa học
            </h2>
          </div>

          <div className="auth-panel-footer">
            <span>ISBN-SYS · V1.0 ENTERPRISE</span>
            <span>HÀ NỘI · 2026</span>
          </div>
        </section>

        {/* Right Form Panel */}
        <div className="auth-form-panel">
          <div className="auth-card">
            <div className="auth-brand-header" style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
              <div>
                <div className="auth-logo-row">
                  <div className="auth-logo-badge" aria-hidden="true">
                    <BrandLogo size={18} />
                  </div>
                  <div>
                    <h1 className="auth-app-name">Đăng nhập hệ thống</h1>
                    <p className="auth-app-tagline" style={{ marginTop: '2px' }}>
                      Cổng truy cập học thuật ConferenceAI
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                className="header-theme-btn"
                onClick={toggleTheme}
                title={theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
                aria-label={theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
              >
                {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
              </button>
            </div>

            {error && (
              <div className="auth-alert-error" role="alert">
                <div>{error}</div>
                {needsVerification && email && (
                  <div style={{ marginTop: '6px' }}>
                    <Link
                      to={`/verify-email?email=${encodeURIComponent(email)}`}
                      className="auth-link-bold"
                    >
                      Xác minh email ngay →
                    </Link>
                  </div>
                )}
              </div>
            )}

            {devNotice && (
              <div className="auth-dev-notice" role="status">
                {devNotice}
              </div>
            )}

            <form onSubmit={handleSubmit} className="auth-form-body">
              <div className="auth-form-group">
                <label className="auth-form-label swiss-field-label" htmlFor="email-input">
                  EMAIL HỌC THUẬT
                </label>
                <div className="auth-input-wrapper">
                  <span className="auth-field-icon" aria-hidden="true">
                    <Mail size={15} />
                  </span>
                  <input
                    id="email-input"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@conference.ai"
                    className="auth-text-input"
                  />
                </div>
              </div>

              <div className="auth-form-group">
                <div className="auth-label-between">
                  <label className="auth-form-label swiss-field-label" htmlFor="password-input">
                    MẬT KHẨU
                  </label>
                  <Link to="/forgot-password" className="auth-link-subtle">
                    Quên mật khẩu?
                  </Link>
                </div>
                <div className="auth-input-wrapper">
                  <span className="auth-field-icon" aria-hidden="true">
                    <Lock size={15} />
                  </span>
                  <input
                    ref={passwordInputRef}
                    id="password-input"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="auth-text-input auth-text-input--with-toggle"
                  />
                  <button
                    type="button"
                    className="auth-pass-toggle"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <button type="submit" disabled={loading} className="auth-btn-primary">
                <span>{loading ? 'Đang xác thực...' : 'Đăng nhập vào hệ thống'}</span>
                <ArrowRight size={15} />
              </button>
            </form>

            {import.meta.env.DEV && (
              <div className="auth-quick-section">
                <p className="auth-quick-label swiss-field-label">ĐIỀN NHANH VAI TRÒ TRẢI NGHIỆM</p>
                <div className="auth-quick-row">
                  <button
                    type="button"
                    onClick={() => handleQuickLogin('Administrator')}
                    className={`auth-quick-btn ${email === 'admin@conference.ai' ? 'is-selected' : ''}`}
                    disabled={loading}
                  >
                    <span>Admin</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickLogin('Organizer')}
                    className={`auth-quick-btn ${email === 'organizer@conference.ai' ? 'is-selected' : ''}`}
                    disabled={loading}
                  >
                    <span>BTC</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickLogin('Author')}
                    className={`auth-quick-btn ${email === 'author@conference.ai' ? 'is-selected' : ''}`}
                    disabled={loading}
                  >
                    <span>Tác giả / PB</span>
                  </button>
                </div>
              </div>
            )}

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
