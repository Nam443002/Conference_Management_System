import React from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { type MenuItem, getSidebarConfigForRoles } from './Sidebar'
import { TopHeader } from './TopHeader'
import { useAuth } from '../contexts/AuthContext'
import type { UserRole } from '../types/auth'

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

  const activeItem: MenuItem | undefined = currentRoleConfig.items.find(
    (item) => pathname === item.route || pathname.startsWith(`${item.route}/`),
  )

  const handleSelectItem = (item: MenuItem) => {
    navigate(item.route)
  }

  return (
    <div className="app-shell-layout swiss-shell">
      <TopHeader
        activeItemId={activeItem?.id}
        menuItems={currentRoleConfig.items}
        categoryTitle={currentRoleConfig.categoryTitle}
        onSelectItem={handleSelectItem}
      />

      <div className="app-workspace">
        <main className="app-page-canvas is-legacy">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
