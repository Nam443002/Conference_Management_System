import React, { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ChevronDown,
  LogOut,
  Menu,
  Search,
  User as UserIcon,
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import type { UserRole } from '../types/auth'

interface TopHeaderProps {
  title?: string
  subtitle?: string
  showSearch?: boolean
  searchValue?: string
  onSearchChange?: (value: string) => void
  searchPlaceholder?: string
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  title,
  subtitle,
  showSearch = false,
  searchValue,
  onSearchChange,
  searchPlaceholder,
}) => {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const role: UserRole = user?.role || 'Author'
  const [showDropdown, setShowDropdown] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!showDropdown) return
    const handleMouseDown = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowDropdown(false)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowDropdown(false)
      }
    }
    document.addEventListener('mousedown', handleMouseDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleMouseDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [showDropdown])

  const roleMeta: Record<UserRole, { badge: string }> = {
    Administrator: { badge: 'Quản trị hệ thống' },
    Organizer: { badge: 'Ban tổ chức' },
    Reviewer: { badge: 'Phản biện viên' },
    Author: { badge: 'Người dùng' },
  }

  const getInitials = (name?: string) => {
    if (!name) return 'U'
    const parts = name.trim().split(' ')
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase()
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
  }

  const handleToggleMobileMenu = () => {
    window.dispatchEvent(new CustomEvent('conferenceai:toggle-mobile-sidebar'))
  }

  return (
    <header className="app-top-header">
      <div className="header-left-cluster">
        <button
          type="button"
          className="mobile-menu-btn"
          onClick={handleToggleMobileMenu}
          aria-label="Mở menu điều hướng"
          title="Menu"
        >
          <Menu size={18} />
        </button>

        {/* Page Title */}
        {(title || subtitle) && (
          <div className="header-page-info">
            {title && <h1>{title}</h1>}
            {subtitle && <p>{subtitle}</p>}
          </div>
        )}

        {/* Search Input Box (only shown when explicitly enabled) */}
        {showSearch && (
          <div className="header-search-wrapper">
            <Search size={15} className="header-search-icon" aria-hidden="true" />
            <input
              type="text"
              value={searchValue ?? ''}
              onChange={(e) => onSearchChange?.(e.target.value)}
              placeholder={searchPlaceholder ?? 'Tìm kiếm...'}
              className="header-search-input"
              aria-label={searchPlaceholder ?? 'Tìm kiếm trong hệ thống'}
            />
          </div>
        )}
      </div>

      {/* Right Controls Cluster */}
      <div className="header-right-cluster">
        <div className="user-profile-menu-container" ref={dropdownRef}>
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
                onClick={() => {
                  setShowDropdown(false)
                  navigate('/profile')
                }}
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
