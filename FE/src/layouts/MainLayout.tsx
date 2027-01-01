import React, { useEffect, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Sidebar, type MenuItem, getSidebarConfigForRoles } from './Sidebar'
import { TopHeader } from './TopHeader'
import { useAuth } from '../contexts/AuthContext'
import type { UserRole } from '../types/auth'

function getRouteBreadcrumb(
  pathname: string,
  categoryTitle: string,
  activeItem: MenuItem,
): string[] {
  if (pathname.startsWith('/conferences/')) {
    return [categoryTitle, 'Hội thảo', 'Chi tiết hội thảo']
  }
  if (pathname === '/profile') {
    return [categoryTitle, 'Hồ sơ cá nhân']
  }
  return [categoryTitle, activeItem.label]
}

export const MainLayout: React.FC = () => {
  const { user } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const pathname = location.pathname
  const userRoles: UserRole[] = user?.roles?.length
    ? user.roles
    : user?.role
      ? [user.role]
      : ['Author']
  const currentRoleConfig = getSidebarConfigForRoles(userRoles)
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

  const breadcrumb = getRouteBreadcrumb(pathname, currentRoleConfig.categoryTitle, activeItem)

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
        {!hasOwnHeader && <TopHeader breadcrumb={breadcrumb} />}

        <main className="app-page-canvas is-legacy">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
