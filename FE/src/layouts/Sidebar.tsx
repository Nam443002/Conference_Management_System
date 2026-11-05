import React from 'react'
import {
  LayoutDashboard,
  Users,
  Calendar,
  BookOpen,
  FileText,
  UserCheck,
  Sparkles,
  BarChart3,
  Settings,
  Layers,
  ExternalLink,
  Bot,
  Share2,
  PieChart,
  Home,
  FilePlus,
  GitMerge,
  Clock,
  HelpCircle,
  LogOut,
} from 'lucide-react'
import { BrandLogo } from '../components/BrandLogo'
import { useAuth } from '../contexts/AuthContext'
import type { UserRole } from '../types/auth'

export interface MenuItem {
  id: string
  label: string
  icon: React.ComponentType<{ size?: number; className?: string }>
}

// eslint-disable-next-line react-refresh/only-export-components
export const sidebarConfigByRole: Record<
  UserRole,
  {
    categoryTitle: string
    items: MenuItem[]
  }
> = {
  Admin: {
    categoryTitle: 'HỆ THỐNG QUẢN TRỊ',
    items: [
      { id: 'overview', label: 'Tổng quan', icon: LayoutDashboard },
      { id: 'accounts', label: 'Tài khoản', icon: Users },
      { id: 'conferences', label: 'Hội thảo', icon: Calendar },
      { id: 'submissions', label: 'Bài gửi', icon: FileText },
      { id: 'reviewers', label: 'Phản biện', icon: UserCheck },
      { id: 'ai', label: 'AI', icon: Sparkles },
      { id: 'reports', label: 'Báo cáo', icon: BarChart3 },
      { id: 'settings', label: 'Cài đặt', icon: Settings },
    ],
  },
  Organizer: {
    categoryTitle: 'BAN TỔ CHỨC HỘI THẢO',
    items: [
      { id: 'overview', label: 'Tổng quan', icon: LayoutDashboard },
      { id: 'conferences', label: 'Hội thảo', icon: BookOpen },
      { id: 'submission-phases', label: 'Giai đoạn - Bài gửi', icon: Layers },
      { id: 'external-papers', label: 'Bài ngoài', icon: ExternalLink },
      { id: 'ai-outline', label: 'Đề cương AI', icon: Bot },
      { id: 'collaboration', label: 'Cộng tác', icon: Share2 },
      { id: 'statistics', label: 'Thống kê', icon: PieChart },
    ],
  },
  Author: {
    categoryTitle: 'CỔNG THÔNG TIN TÁC GIẢ',
    items: [
      { id: 'home', label: 'Trang chủ', icon: Home },
      { id: 'submissions', label: 'Bài gửi', icon: FileText },
      { id: 'new-submission', label: 'Bài nộp mới', icon: FilePlus },
      { id: 'external-papers', label: 'Bài ngoài', icon: ExternalLink },
      { id: 'submission-flow', label: 'Quy trình nộp bài', icon: GitMerge },
      { id: 'history', label: 'Lịch sử', icon: Clock },
      { id: 'ai-assistant', label: 'Trợ lý AI', icon: Bot },
      { id: 'support', label: 'Hỗ trợ', icon: HelpCircle },
    ],
  },
}

interface SidebarProps {
  activeItemId: string
  onSelectItem: (item: MenuItem) => void
}

export const Sidebar: React.FC<SidebarProps> = ({ activeItemId, onSelectItem }) => {
  const { user, logout } = useAuth()
  const role: UserRole = user?.role || 'Admin'
  const config = sidebarConfigByRole[role] || sidebarConfigByRole.Admin

  return (
    <aside className="app-sidebar">
      {/* Brand Header */}
      <div className="sidebar-brand-box">
        <div className="brand-logo-mark" aria-hidden="true">
          <BrandLogo size={22} />
        </div>
        <div className="brand-text-box">
          <span className="brand-name">ConferenceAI</span>
        </div>
      </div>

      {/* Category header */}
      <div className="sidebar-category-header">
        <span className="sidebar-category-title">{config.categoryTitle}</span>
      </div>

      {/* Navigation Menu */}
      <nav className="sidebar-nav-container" aria-label="Menu điều hướng">
        <div className="sidebar-menu-list">
          {config.items.map((item) => {
            const Icon = item.icon
            const isActive = activeItemId === item.id

            return (
              <button
                key={item.id}
                type="button"
                className={`sidebar-nav-item ${isActive ? 'active' : ''}`}
                onClick={() => onSelectItem(item)}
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
        </div>
      </div>
    </aside>
  )
}
