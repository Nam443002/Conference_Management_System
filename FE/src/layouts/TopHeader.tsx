import React, { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ChevronDown,
  ChevronRight,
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
  breadcrumb?: string[]
}

const HeaderAvatar: React.FC<{
  avatarUrl?: string | null
  fullName?: string
  initials: string
}> = ({ avatarUrl, fullName, initials }) => {
  const [imgError, setImgError] = useState(false)

  if (avatarUrl && !imgError) {
    return (
      <img
        src={avatarUrl}
        alt={fullName || 'Ảnh đại diện'}
        onError={() => setImgError(true)}
        className="header-avatar-img"
      />
    )
  }

  return <span>{initials}</span>
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  title,
  subtitle,
  showSearch = false,
  breadcrumb,
}) => {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const userRoles: UserRole[] = user?.roles?.length
    ? user.roles
    : user?.role
      ? [user.role]
      : ['Author']
  const [showDropdown, setShowDropdown] = useState(false)
  const dropdownContainerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!showDropdown) return

    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownContainerRef.current &&
        !dropdownContainerRef.current.contains(event.target as Node)
      ) {
        setShowDropdown(false)
      }
    }

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowDropdown(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [showDropdown])

  const getRoleDisplayLabel = (roles: UserRole[]): string => {
    if (roles.includes('Administrator')) return 'Quản trị hệ thống'
    if (roles.includes('Organizer')) return 'Ban tổ chức'
    if (roles.includes('Author') && roles.includes('Reviewer')) return 'Tác giả • Phản biện'
    if (roles.includes('Reviewer')) return 'Phản biện viên'
    return 'Tác giả'
  }

  const roleBadgeLabel = getRoleDisplayLabel(userRoles)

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

        {/* Page Title (for pages managing their own header title) */}
        {(title || subtitle) && (
          <div className="header-page-info">
            {title && <h1>{title}</h1>}
            {subtitle && <p>{subtitle}</p>}
          </div>
        )}

        {/* Lightweight contextual breadcrumb to avoid duplicate H1 headings */}
        {!title && !subtitle && breadcrumb && breadcrumb.length > 0 && (
          <nav className="header-breadcrumb" aria-label="Vị trí hiện tại">
            {breadcrumb.map((crumb, idx) => {
              const isLast = idx === breadcrumb.length - 1
              return (
                <React.Fragment key={`${crumb}-${idx}`}>
                  {idx > 0 && (
                    <ChevronRight size={14} className="header-breadcrumb-sep" aria-hidden="true" />
                  )}
                  <span className={isLast ? 'header-breadcrumb-current' : 'header-breadcrumb-parent'}>
                    {crumb}
                  </span>
                </React.Fragment>
              )
            })}
          </nav>
        )}

        {/* Search Input Box (only shown when explicitly enabled) */}
        {showSearch && (
          <div className="header-search-wrapper">
            <Search size={15} className="header-search-icon" aria-hidden="true" />
            <input
              type="text"
              placeholder="Tìm kiếm..."
              className="header-search-input"
              aria-label="Tìm kiếm trong hệ thống"
            />
          </div>
        )}
      </div>

      {/* Right Controls Cluster */}
      <div className="header-right-cluster">
        <div className="user-profile-menu-container" ref={dropdownContainerRef}>
          <button
            type="button"
            className="user-profile-capsule"
            onClick={() => setShowDropdown((prev) => !prev)}
            aria-expanded={showDropdown}
            aria-haspopup="menu"
          >
            <div className="user-avatar-circle user-avatar-circle--clip">
              <HeaderAvatar
                key={user?.avatarUrl ?? 'initials'}
                avatarUrl={user?.avatarUrl}
                fullName={user?.fullName}
                initials={getInitials(user?.fullName)}
              />
            </div>
            <div className="user-details-text">
              <span className="user-fullname">{user?.fullName || 'Người dùng'}</span>
              <span className="user-role-badge">
                <span className="user-role-dot" aria-hidden="true" />
                {user?.academicTitle ? `${user.academicTitle} · ${roleBadgeLabel}` : roleBadgeLabel}
              </span>
            </div>
            <ChevronDown size={14} className="user-dropdown-arrow" aria-hidden="true" />
          </button>

          {showDropdown && (
            <div className="user-flyout-dropdown" role="menu">
              <div className="user-flyout-header">
                <span className="flyout-user-name">{user?.fullName}</span>
                <span className="flyout-user-email">{user?.email}</span>
              </div>
              <div className="user-flyout-divider" />
              <button
                type="button"
                role="menuitem"
                className="user-flyout-item"
                onClick={() => {
                  setShowDropdown(false)
                  navigate('/profile')
                }}
              >
                <UserIcon size={14} aria-hidden="true" />
                <span>Hồ sơ cá nhân</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="user-flyout-item logout"
                onClick={() => {
                  setShowDropdown(false)
                  logout()
                }}
              >
                <LogOut size={14} aria-hidden="true" />
                <span>Đăng xuất</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
