import React from 'react'
import { Link, Navigate } from 'react-router-dom'
import { ShieldAlert } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import type { UserRole } from '../types/auth'

interface ProtectedRouteProps {
  children: React.ReactNode
  roles?: UserRole[]
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, roles }) => {
  const { isAuthenticated, user } = useAuth()

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  if (roles && roles.length > 0) {
    const userRoles = user?.roles?.length ? user.roles : user?.role ? [user.role] : []
    const hasPermission = roles.some((role) => userRoles.includes(role))
    if (!hasPermission) {
      return (
        <div className="page-container">
          <div className="craft-surface empty-content-card">
            <div className="empty-content-inner">
              <div className="empty-content-icon-wrap" aria-hidden="true">
                <ShieldAlert size={28} color="#DC2626" />
              </div>
              <h2 className="empty-content-title">Không có quyền truy cập</h2>
              <p className="empty-content-subtitle">
                Tài khoản của bạn không thuộc vai trò được phép truy cập phân hệ này.
              </p>
              <Link to="/" className="btn btn-primary" style={{ marginTop: '18px' }}>
                Quay về trang chính
              </Link>
            </div>
          </div>
        </div>
      )
    }
  }

  return <>{children}</>
}
