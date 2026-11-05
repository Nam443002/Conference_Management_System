import React, { useState } from 'react'
import {
  Search,
  Bell,
  ChevronDown,
  LogOut,
  User as UserIcon,
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import type { UserRole } from '../types/auth'

interface TopHeaderProps {
  title?: string
  subtitle?: string
  showSearch?: boolean
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  title,
  subtitle,
  showSearch = true,
}) => {
  const { user, logout } = useAuth()
  const role: UserRole = user?.role || 'Admin'
  const [showDropdown, setShowDropdown] = useState(false)

  const roleMeta: Record<UserRole, { badge: string }> = {
    Admin: { badge: 'Quản trị hệ thống' },
    Organizer: { badge: 'Ban tổ chức' },
    Author: { badge: 'Tác giả' },
  }

  const getInitials = (name?: string) => {
    if (!name) return 'U'
    const parts = name.trim().split(' ')
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase()
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
  }

  return (
    <header className="app-top-header">
      {/* Page Title */}
      {(title || subtitle) && (
        <div className="header-page-info">
          {title && <h1>{title}</h1>}
          {subtitle && <p>{subtitle}</p>}
        </div>
      )}

      {/* Search Input Box */}
      {showSearch && (
        <div className="header-search-wrapper">
          <Search size={15} className="header-search-icon" aria-hidden="true" />
          <input
            type="text"
            placeholder="Vui lòng nhập từ khóa tìm kiếm..."
            className="header-search-input"
            aria-label="Tìm kiếm trong hệ thống"
          />
        </div>
      )}

      {/* Right Controls Cluster */}
      <div className="header-right-cluster">
        {/* Notification Icon */}
        <button
          type="button"
          className="header-notification-btn"
          title="Thông báo hệ thống"
          aria-label="Thông báo"
        >
          <Bell size={17} />
          <span className="notification-status-dot" />
        </button>

        {/* User Profile Capsule */}
        <div className="user-profile-menu-container">
          <button
            type="button"
            className="user-profile-capsule"
            onClick={() => setShowDropdown(!showDropdown)}
            aria-expanded={showDropdown}
            aria-haspopup="true"
          >
            <div className="user-avatar-circle">
              <span>{getInitials(user?.fullName)}</span>
            </div>
            <div className="user-details-text">
              <span className="user-fullname">{user?.fullName || 'Người dùng'}</span>
              <span className="user-role-badge">
                <span className="user-role-dot" aria-hidden="true" />
                {user?.academicTitle || roleMeta[role].badge}
              </span>
            </div>
            <ChevronDown size={14} className="user-dropdown-arrow" />
          </button>

          {/* Flyout Menu */}
          {showDropdown && (
            <div className="user-flyout-dropdown">
              <div className="user-flyout-header">
                <span className="flyout-user-name">{user?.fullName}</span>
                <span className="flyout-user-email">{user?.email}</span>
              </div>
              <div className="user-flyout-divider" />
              <button
                type="button"
                className="user-flyout-item"
                onClick={() => setShowDropdown(false)}
              >
                <UserIcon size={14} />
                <span>Hồ sơ cá nhân</span>
              </button>
              <button
                type="button"
                className="user-flyout-item logout"
                onClick={() => {
                  setShowDropdown(false)
                  logout()
                }}
              >
                <LogOut size={14} />
                <span>Đăng xuất</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
