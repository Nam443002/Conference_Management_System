import React from 'react'
import {
  BarChart3,
  BookOpen,
  Calendar,
  ClipboardCheck,
  FileText,
  History,
  LayoutDashboard,
  LogOut,
  Settings,
  Sparkles,
  UserCheck,
  UserCog,
  Users,
  X,
} from 'lucide-react'
import { BrandLogo } from '../components/BrandLogo'
import { useAuth } from '../contexts/AuthContext'
import type { UserRole } from '../types/auth'

export interface MenuItem {
  id: string
  label: string
  route: string
  icon: React.ComponentType<{ size?: number; className?: string }>
}

const adminMenuItems: MenuItem[] = [
  { id: 'dashboard', label: 'Tổng quan', route: '/dashboard', icon: LayoutDashboard },
  { id: 'users', label: 'Tài khoản', route: '/users', icon: Users },
  { id: 'conferences', label: 'Hội thảo', route: '/conferences', icon: Calendar },
  { id: 'submissions', label: 'Bài nộp', route: '/submissions', icon: FileText },
  { id: 'reviewers', label: 'Phản biện', route: '/reviewers', icon: ClipboardCheck },
  { id: 'reviewer-requests', label: 'Duyệt Reviewer', route: '/reviewer-requests', icon: UserCheck },
  { id: 'documents', label: 'Tài liệu & AI', route: '/documents', icon: Sparkles },
  { id: 'reports', label: 'Báo cáo', route: '/reports', icon: BarChart3 },
  { id: 'audit-logs', label: 'Nhật ký hệ thống', route: '/audit-logs', icon: History },
  { id: 'settings', label: 'Cài đặt hệ thống', route: '/settings', icon: Settings },
]

const organizerMenuItems: MenuItem[] = [
  { id: 'dashboard', label: 'Tổng quan', route: '/dashboard', icon: LayoutDashboard },
  { id: 'conferences', label: 'Hội thảo', route: '/conferences', icon: BookOpen },
  { id: 'submissions', label: 'Bài nộp', route: '/submissions', icon: FileText },
  { id: 'reviewers', label: 'Phản biện', route: '/reviewers', icon: ClipboardCheck },
  { id: 'reviewer-requests', label: 'Duyệt Reviewer', route: '/reviewer-requests', icon: UserCheck },
  { id: 'documents', label: 'Tài liệu & AI', route: '/documents', icon: Sparkles },
  { id: 'reports', label: 'Báo cáo', route: '/reports', icon: BarChart3 },
  { id: 'audit-logs', label: 'Nhật ký hội thảo', route: '/audit-logs', icon: History },
]

function buildScientificUserMenuItems(includeReviewer: boolean): MenuItem[] {
  const items: MenuItem[] = [
    { id: 'dashboard', label: 'Tổng quan', route: '/dashboard', icon: LayoutDashboard },
    { id: 'conferences', label: 'Hội thảo', route: '/conferences', icon: Calendar },
    { id: 'submissions', label: 'Bài nộp của tôi', route: '/submissions', icon: FileText },
  ]

  if (includeReviewer) {
    items.push({
      id: 'reviewers',
      label: 'Bài được phân công',
      route: '/reviewers',
      icon: ClipboardCheck,
    })
  }

  items.push(
    { id: 'reviewer-requests', label: 'Đăng ký Reviewer', route: '/reviewer-requests', icon: UserCheck },
    { id: 'documents', label: 'Tài liệu PDF', route: '/documents', icon: Sparkles },
    { id: 'profile', label: 'Hồ sơ cá nhân', route: '/profile', icon: UserCog },
  )

  return items
}

// eslint-disable-next-line react-refresh/only-export-components
export function getSidebarConfigForRoles(roles?: UserRole[]): {
  categoryTitle: string
  items: MenuItem[]
} {
  const userRoles = roles && roles.length > 0 ? roles : (['Author'] as UserRole[])

  if (userRoles.includes('Administrator')) {
    return {
      categoryTitle: 'HỆ THỐNG QUẢN TRỊ',
      items: adminMenuItems,
    }
  }

  if (userRoles.includes('Organizer')) {
    return {
      categoryTitle: 'BAN TỔ CHỨC HỘI THẢO',
      items: organizerMenuItems,
    }
  }

  const hasReviewerRole = userRoles.includes('Reviewer')
  return {
    categoryTitle: hasReviewerRole ? 'NGƯỜI DÙNG & PHẢN BIỆN' : 'CỔNG THÔNG TIN NGƯỜI DÙNG',
    items: buildScientificUserMenuItems(hasReviewerRole),
  }
}

interface SidebarProps {
  activeItemId: string
  onSelectItem: (item: MenuItem) => void
  mobileOpen?: boolean
  onCloseMobile?: () => void
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeItemId,
  onSelectItem,
  mobileOpen = false,
  onCloseMobile,
}) => {
  const { user, logout } = useAuth()
  const userRoles: UserRole[] = user?.roles?.length
    ? user.roles
    : user?.role
      ? [user.role]
      : ['Author']
  const config = getSidebarConfigForRoles(userRoles)

  return (
    <aside className={`app-sidebar ${mobileOpen ? 'mobile-open' : ''}`}>
      {/* Brand Header */}
      <div className="sidebar-brand-box">
        <div className="sidebar-brand-left">
          <div className="brand-logo-mark" aria-hidden="true">
            <BrandLogo size={22} />
          </div>
          <div className="brand-text-box">
            <span className="brand-name">ConferenceAI</span>
            <span className="brand-subtitle">Academic Platform</span>
          </div>
        </div>
        {onCloseMobile && (
          <button
            type="button"
            className="sidebar-close-btn"
            onClick={onCloseMobile}
            aria-label="Đóng menu điều hướng"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {/* Navigation Menu */}
      <nav className="sidebar-nav-container" aria-label="Menu điều hướng">
        <div className="sidebar-category-header">
          <span className="sidebar-category-title">{config.categoryTitle}</span>
        </div>

        <div className="sidebar-menu-list">
          {config.items.map((item) => {
            const Icon = item.icon
            const isActive = activeItemId === item.id

            return (
              <button
                key={item.id}
                type="button"
                title={item.label}
                className={`sidebar-nav-item ${isActive ? 'active' : ''}`}
                onClick={() => {
                  onSelectItem(item)
                  onCloseMobile?.()
                }}
              >
                <Icon size={17} className="sidebar-nav-icon" />
                <span className="sidebar-nav-label">{item.label}</span>
              </button>
            )
          })}
        </div>
      </nav>

      {/* Footer / Logout */}
      <div className="sidebar-bottom-actions">
        <button
          type="button"
          className="sidebar-logout-btn"
          onClick={logout}
          title="Đăng xuất khỏi hệ thống"
        >
          <LogOut size={16} />
          <span>Đăng xuất</span>
        </button>
        <div className="sidebar-version-tag">
          <span>Phiên bản 1.0</span>
          <span>Enterprise</span>
        </div>
      </div>
    </aside>
  )
}
