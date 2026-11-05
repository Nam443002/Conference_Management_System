import React, { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Lock, Mail, ArrowRight, ShieldCheck, UserCheck, GraduationCap } from 'lucide-react'
import { BrandLogo } from '../components/BrandLogo'
import { authApi } from '../api/authApi'
import { useAuth } from '../contexts/AuthContext'
import type { UserRole } from '../types/auth'

export const LoginPage: React.FC = () => {
  const navigate = useNavigate()
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      const response = await authApi.login({ email, password })
      login(response.user, response.accessToken)
      navigate('/')
    } catch {
      setError('Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin.')
    } finally {
      setLoading(false)
    }
  }

  const handleQuickLogin = async (selectedRole: UserRole) => {
    setLoading(true)
    setError(null)
    try {
      const defaultEmail =
        selectedRole === 'Admin'
          ? 'admin@conferenceai.vn'
          : selectedRole === 'Organizer'
          ? 'partner@conferenceai.vn'
          : 'nguyenvanan.dev@gmail.com'

      const response = await authApi.login({
        email: defaultEmail,
        password: 'password123',
        role: selectedRole,
      })
      login(response.user, response.accessToken)
      navigate('/')
    } catch {
      setError('Đăng nhập nhanh thất bại.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        {/* Brand Header */}
        <div className="auth-brand-header">
          <div className="auth-logo-badge" aria-hidden="true">
            <BrandLogo size={24} />
          </div>
          <h1 className="auth-app-name">ConferenceAI</h1>
          <p className="auth-app-tagline">
            Hệ thống quản lý hội thảo và nộp bài nghiên cứu khoa học
          </p>
        </div>

        {error && <div className="auth-alert-error" role="alert">{error}</div>}

        <form onSubmit={handleSubmit} className="auth-form-body">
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
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@conferenceai.vn"
                className="auth-text-input"
              />
            </div>
          </div>

          {/* Password */}
          <div className="auth-form-group">
            <div className="auth-label-between">
              <label className="auth-form-label" htmlFor="password-input">
                Mật khẩu
              </label>
              <a href="#forgot" className="auth-link-subtle">
                Quên mật khẩu?
              </a>
            </div>
            <div className="auth-input-wrapper">
              <Lock size={16} className="auth-field-icon" aria-hidden="true" />
              <input
                id="password-input"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="auth-text-input"
              />
            </div>
          </div>

          {/* Submit button */}
          <button type="submit" disabled={loading} className="auth-btn-primary">
            <span>{loading ? 'Đang xác thực...' : 'Đăng nhập vào hệ thống'}</span>
            <ArrowRight size={16} />
          </button>
        </form>

        {/* Quick Demo 1-Click Buttons */}
        <div className="auth-quick-section">
          <p className="auth-quick-label">⚡ Đăng nhập nhanh:</p>
          <div className="auth-quick-row">
            <button
              type="button"
              onClick={() => handleQuickLogin('Admin')}
              className="auth-quick-btn admin"
              disabled={loading}
              title="Đăng nhập tài khoản Quản trị hệ thống"
            >
              <ShieldCheck size={14} />
              <span>Admin</span>
            </button>
            <button
              type="button"
              onClick={() => handleQuickLogin('Organizer')}
              className="auth-quick-btn organizer"
              disabled={loading}
              title="Đăng nhập tài khoản Ban tổ chức"
            >
              <UserCheck size={14} />
              <span>BTC</span>
            </button>
            <button
              type="button"
              onClick={() => handleQuickLogin('Author')}
              className="auth-quick-btn author"
              disabled={loading}
              title="Đăng nhập tài khoản Tác giả"
            >
              <GraduationCap size={14} />
              <span>Tác giả</span>
            </button>
          </div>
        </div>

        {/* Register link */}
        <div className="auth-bottom-switch">
          <span>Chưa có tài khoản? </span>
          <Link to="/register" className="auth-link-bold">
            Đăng ký tài khoản mới
          </Link>
        </div>
      </div>
    </div>
  )
}
