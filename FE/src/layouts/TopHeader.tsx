import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ChevronDown,
  LogOut,
  Menu,
  Moon,
  Search,
  Sun,
  User as UserIcon,
  X,
} from 'lucide-react'
import { BrandLogo } from '../components/BrandLogo'
import { useAuth } from '../contexts/AuthContext'
import { useTheme } from '../context/ThemeContext'
import type { UserRole } from '../types/auth'
import type { MenuItem } from './Sidebar'

interface TopHeaderProps {
  activeItemId?: string
  menuItems?: MenuItem[]
  categoryTitle?: string
  onSelectItem?: (item: MenuItem) => void
  title?: string
  subtitle?: string
  showSearch?: boolean
  searchValue?: string
  onSearchChange?: (value: string) => void
  searchPlaceholder?: string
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
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          borderRadius: '2px',
          display: 'block',
        }}
      />
    )
  }

  return <span>{initials}</span>
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  activeItemId,
  menuItems = [],
  categoryTitle,
  onSelectItem,
}) => {
  const { user, logout } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const isMac =
    typeof navigator !== 'undefined' &&
    /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent)
  const cmdShortcutLabel = isMac ? '⌘K' : 'Ctrl K'
  const userRoles: UserRole[] = user?.roles?.length
    ? user.roles
    : user?.role
      ? [user.role]
      : ['Author']

  const [showDropdown, setShowDropdown] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [cmdOpen, setCmdOpen] = useState(false)
  const [cmdQuery, setCmdQuery] = useState('')
  const dropdownRef = useRef<HTMLDivElement>(null)
  const cmdInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!showDropdown) return
    const handleMouseDown = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowDropdown(false)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowDropdown(false)
    }
    document.addEventListener('mousedown', handleMouseDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleMouseDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [showDropdown])

  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCmdOpen((prev) => !prev)
        setCmdQuery('')
      } else if (e.key === 'Escape' && cmdOpen) {
        setCmdOpen(false)
      }
    }
    window.addEventListener('keydown', handleGlobalKey)
    return () => window.removeEventListener('keydown', handleGlobalKey)
  }, [cmdOpen])

  useEffect(() => {
    if (cmdOpen) {
      const id = window.setTimeout(() => cmdInputRef.current?.focus(), 15)
      return () => window.clearTimeout(id)
    }
  }, [cmdOpen])

  const getRoleDisplayLabel = (roles: UserRole[]): string => {
    if (roles.includes('Administrator')) return 'QUẢN TRỊ HỆ THỐNG'
    if (roles.includes('Organizer')) return 'BAN TỔ CHỨC HỘI THẢO'
    if (roles.includes('Author') && roles.includes('Reviewer')) return 'TÁC GIẢ & PHẢN BIỆN'
    if (roles.includes('Reviewer')) return 'PHẢN BIỆN VIÊN'
    return 'TÁC GIẢ'
  }

  const roleTag = categoryTitle || getRoleDisplayLabel(userRoles)

  const getInitials = (name?: string) => {
    if (!name) return 'U'
    const parts = name.trim().split(/\s+/)
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase()
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
  }

  const cmdActions = useMemo(() => {
    const navActions = menuItems.map((item) => ({
      id: `nav-${item.id}`,
      group: 'ĐIỀU HƯỚNG',
      label: item.label,
      hint: item.route,
      run: () => {
        if (onSelectItem) onSelectItem(item)
        else navigate(item.route)
      },
    }))

    return [
      ...navActions,
      {
        id: 'action-profile',
        group: 'TÀI KHOẢN & GIAO DIỆN',
        label: 'Hồ sơ cá nhân',
        hint: '/profile',
        run: () => navigate('/profile'),
      },
      {
        id: 'action-theme',
        group: 'TÀI KHOẢN & GIAO DIỆN',
        label: theme === 'dark' ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối',
        hint: 'Theme',
        run: () => toggleTheme(),
      },
    ]
  }, [menuItems, navigate, onSelectItem, theme, toggleTheme])

  const filteredCmdActions = useMemo(() => {
    const q = cmdQuery.trim().toLowerCase()
    if (!q) return cmdActions
    return cmdActions.filter(
      (a) => a.label.toLowerCase().includes(q) || a.hint.toLowerCase().includes(q),
    )
  }, [cmdActions, cmdQuery])

  const handleNavClick = (item: MenuItem) => {
    setMobileMenuOpen(false)
    if (onSelectItem) onSelectItem(item)
    else navigate(item.route)
  }

  return (
    <>
      <header className="swiss-masthead">
        {/* Tier 1: Brand Wordmark & Utility Controls */}
        <div className="swiss-masthead-tier1">
          <div className="swiss-masthead-inner">
            <div className="swiss-brand-cluster">
              <button
                type="button"
                className="swiss-mobile-toggle"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-label={mobileMenuOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
              >
                {mobileMenuOpen ? <X size={17} /> : <Menu size={17} />}
              </button>

              <button
                type="button"
                className="swiss-brand-btn"
                onClick={() => navigate('/dashboard')}
              >
                <span className="swiss-brand-mark" aria-hidden="true">
                  <BrandLogo size={16} />
                </span>
                <span className="swiss-brand-wordmark">ConferenceAI</span>
              </button>
            </div>

            <div className="swiss-utility-cluster">
              <button
                type="button"
                className="swiss-cmd-trigger"
                onClick={() => {
                  setCmdQuery('')
                  setCmdOpen(true)
                }}
                aria-label="Mở tìm kiếm nhanh"
              >
                <Search size={13} aria-hidden="true" />
                <span>Tìm nhanh...</span>
                <kbd className="swiss-kbd">{cmdShortcutLabel}</kbd>
              </button>

              <button
                type="button"
                className="header-theme-btn"
                onClick={toggleTheme}
                title={theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
                aria-label={theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
              >
                {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
              </button>

              <div className="user-profile-menu-container" ref={dropdownRef}>
                <button
                  type="button"
                  className="user-profile-capsule"
                  onClick={() => setShowDropdown((prev) => !prev)}
                  aria-expanded={showDropdown}
                  aria-haspopup="true"
                >
                  <div className="user-avatar-circle" style={{ overflow: 'hidden' }}>
                    <HeaderAvatar
                      key={user?.avatarUrl ?? 'initials'}
                      avatarUrl={user?.avatarUrl}
                      fullName={user?.fullName}
                      initials={getInitials(user?.fullName)}
                    />
                  </div>
                  <span className="user-fullname">{user?.fullName || 'Người dùng'}</span>
                  <ChevronDown size={13} className="user-dropdown-arrow" />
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

              <button
                type="button"
                className="header-logout-btn"
                onClick={logout}
                title="Đăng xuất khỏi hệ thống"
                aria-label="Đăng xuất khỏi hệ thống"
              >
                <LogOut size={15} />
              </button>
            </div>
          </div>
        </div>

        {/* Tier 2: Horizontal Editorial Sub-Navigation */}
        {menuItems.length > 0 && (
          <div className="swiss-masthead-tier2">
            <div className="swiss-masthead-inner swiss-subnav-inner">
              <nav className="swiss-subnav-list" aria-label="Điều hướng chính">
                {menuItems.map((item) => {
                  const isActive = activeItemId === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`swiss-subnav-item ${isActive ? 'active' : ''}`}
                      onClick={() => handleNavClick(item)}
                    >
                      <span>{item.label}</span>
                    </button>
                  )
                })}
              </nav>
              <span className="swiss-role-tag">{roleTag}</span>
            </div>
          </div>
        )}

        {/* Mobile Dropdown Menu */}
        {mobileMenuOpen && menuItems.length > 0 && (
          <nav className="swiss-mobile-nav" aria-label="Menu điều hướng di động">
            {menuItems.map((item) => {
              const Icon = item.icon
              const isActive = activeItemId === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`swiss-mobile-nav-item ${isActive ? 'active' : ''}`}
                  onClick={() => handleNavClick(item)}
                >
                  <Icon size={15} />
                  <span>{item.label}</span>
                </button>
              )
            })}
          </nav>
        )}
      </header>

      {/* Command Palette (Ctrl+K / ⌘K) */}
      {cmdOpen && (
        <div
          className="swiss-cmd-overlay"
          onClick={() => setCmdOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Tìm kiếm và điều hướng nhanh"
        >
          <div className="swiss-cmd-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="swiss-cmd-search">
              <Search size={15} aria-hidden="true" />
              <input
                ref={cmdInputRef}
                type="text"
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Tìm nhanh trang, hồ sơ hoặc đổi giao diện..."
                className="swiss-cmd-input"
              />
              <kbd className="swiss-kbd">ESC</kbd>
            </div>
            <div className="swiss-cmd-list">
              {filteredCmdActions.length === 0 ? (
                <div className="swiss-cmd-empty">Không tìm thấy mục phù hợp.</div>
              ) : (
                filteredCmdActions.map((act) => (
                  <button
                    key={act.id}
                    type="button"
                    className="swiss-cmd-item"
                    onClick={() => {
                      act.run()
                      setCmdOpen(false)
                    }}
                  >
                    <span>{act.label}</span>
                    <span className="conf-pill">{act.hint}</span>
                  </button>
                ))
              )}
            </div>
            <div className="swiss-cmd-footer">
              <span>ConferenceAI · Academic Press</span>
              <span>{cmdShortcutLabel} để mở · ESC để đóng</span>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
