import React, { useEffect, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Sidebar, type MenuItem, sidebarConfigByRole } from './Sidebar'
import { TopHeader } from './TopHeader'
import { useAuth } from '../contexts/AuthContext'
import type { UserRole } from '../types/auth'

export const MainLayout: React.FC = () => {
  const { user } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const pathname = location.pathname
  const role: UserRole = user?.role || 'Author'
  const currentRoleConfig = sidebarConfigByRole[role] || sidebarConfigByRole.Author
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)

  useEffect(() => {
    const handleToggleMobile = () => setMobileSidebarOpen((prev) => !prev)
    window.addEventListener('conferenceai:toggle-mobile-sidebar', handleToggleMobile)
    return () => {
      window.removeEventListener('conferenceai:toggle-mobile-sidebar', handleToggleMobile)
    }
  }, [])

  const activeItem: MenuItem =
    currentRoleConfig.items.find(
      (item) => pathname === item.route || pathname.startsWith(`${item.route}/`),
    ) || currentRoleConfig.items[0]

  const handleSelectItem = (item: MenuItem) => {
    navigate(item.route)
  }

  const hasOwnHeader =
    pathname === '/dashboard' ||
    pathname === '/submissions' ||
    pathname.startsWith('/submissions/') ||
    pathname === '/settings'

  return (
    <div className="app-shell-layout">
      {mobileSidebarOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setMobileSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <Sidebar
        activeItemId={activeItem.id}
        onSelectItem={handleSelectItem}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <div className="app-workspace">
        {!hasOwnHeader && <TopHeader />}

        <main className="app-page-canvas is-legacy">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
