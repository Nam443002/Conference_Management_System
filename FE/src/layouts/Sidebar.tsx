import React from 'react'
import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  FileText,
  Users,
  BarChart3,
  Settings,
} from 'lucide-react'

export const Sidebar: React.FC = () => {
  const navItems = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/submissions', label: 'Bài nộp', icon: FileText },
    { to: '/reviewers', label: 'Phản biện', icon: Users },
    { to: '/reports', label: 'Báo cáo', icon: BarChart3 },
    { to: '/settings', label: 'Cài đặt', icon: Settings },
  ]

  return (
    <aside className="sidebar">
      {/* Brand Header */}
      <div className="sidebar-header">
        <div className="brand-icon">I</div>
        <div className="brand-info">
          <span className="brand-title">ICSE 2026</span>
          <span className="brand-sub">CONFERENCE PANEL</span>
        </div>
      </div>

      {/* Nav Links */}
      <nav className="sidebar-nav">
        {navItems.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              <Icon size={18} />
              <span>{item.label}</span>
            </NavLink>
          )
        })}
      </nav>

      {/* Bottom User Info */}
      <div className="sidebar-footer">
        <img
          src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80"
          alt="Ban tổ chức"
          className="sidebar-user-avatar"
        />
        <div className="sidebar-user-info">
          <span className="sidebar-user-name">Ban tổ chức</span>
          <span className="sidebar-user-role">admin@icse2026.org</span>
        </div>
      </div>
    </aside>
  )
}
