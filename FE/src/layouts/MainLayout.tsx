import React, { useState } from 'react'
import { Home } from 'lucide-react'
import { Sidebar, type MenuItem, sidebarConfigByRole } from './Sidebar'
import { TopHeader } from './TopHeader'
import { EmptyContentCard } from '../components/EmptyContentCard'
import { useAuth } from '../contexts/AuthContext'
import type { UserRole } from '../types/auth'

// Import 9 specialized high-craft views
import { AdminOverviewView } from '../pages/views/AdminOverviewView'
import { AdminAccountsView } from '../pages/views/AdminAccountsView'
import { AdminCreatePartnerView } from '../pages/views/AdminCreatePartnerView'
import { OrganizerOverviewView } from '../pages/views/OrganizerOverviewView'
import { OrganizerCreateConferenceView } from '../pages/views/OrganizerCreateConferenceView'
import { OrganizerSubmissionsView } from '../pages/views/OrganizerSubmissionsView'
import { AuthorPortalView } from '../pages/views/AuthorPortalView'
import { ConferenceDetailView } from '../pages/views/ConferenceDetailView'
import { AuthorCreateSubmissionView } from '../pages/views/AuthorCreateSubmissionView'

interface RoleMeta {
  section: string
  loadTime: string
}

const roleMetaMap: Record<UserRole, RoleMeta> = {
  Admin: {
    section: 'Hệ thống Quản trị',
    loadTime: '18 ms',
  },
  Organizer: {
    section: 'Ban tổ chức Hội thảo',
    loadTime: '14 ms',
  },
  Author: {
    section: 'Cổng thông tin Tác giả',
    loadTime: '12 ms',
  },
}

export const MainLayout: React.FC = () => {
  const { user } = useAuth()
  const role: UserRole = user?.role || 'Admin'
  const meta = roleMetaMap[role] || roleMetaMap.Admin

  const currentRoleConfig = sidebarConfigByRole[role] || sidebarConfigByRole.Admin
  const [selectedItemId, setSelectedItemId] = useState<string>('')
  const [subView, setSubView] = useState<string | null>(null)
  const [selectedPaperId, setSelectedPaperId] = useState<string>('VCAI-2026-0842')

  // Automatically falls back to the role's default first item
  const activeItem: MenuItem =
    currentRoleConfig.items.find((item) => item.id === selectedItemId) ||
    currentRoleConfig.items[0]

  const handleSelectItem = (item: MenuItem) => {
    setSelectedItemId(item.id)
    setSubView(null)
  }

  // Render the appropriate view based on role and active item/subView
  const renderViewContent = () => {
    if (role === 'Admin') {
      if (activeItem.id === 'overview') {
        return (
          <AdminOverviewView
            onNavigateToAccounts={() => {
              setSelectedItemId('accounts')
              setSubView(null)
            }}
          />
        )
      }
      if (activeItem.id === 'accounts') {
        if (subView === 'create-partner') {
          return (
            <AdminCreatePartnerView
              onBackToAccounts={() => setSubView(null)}
            />
          )
        }
        return (
          <AdminAccountsView
            onNavigateToCreatePartner={() => setSubView('create-partner')}
          />
        )
      }
      // Fallback for other admin items
      return (
        <div className="craft-surface p-8">
          <EmptyContentCard
            title={activeItem.label}
            subtitle="Phân hệ chức năng quản trị đang được tối ưu hóa theo chuẩn Impeccable."
          />
        </div>
      )
    }

    if (role === 'Organizer') {
      if (activeItem.id === 'overview') {
        return (
          <OrganizerOverviewView
            onNavigateToCreateConference={() => {
              setSelectedItemId('conferences')
              setSubView(null)
            }}
            onNavigateToSubmissions={() => {
              setSelectedItemId('submission-phases')
              setSubView(null)
            }}
          />
        )
      }
      if (activeItem.id === 'conferences') {
        return (
          <OrganizerCreateConferenceView
            onBackToOverview={() => {
              setSelectedItemId('overview')
              setSubView(null)
            }}
          />
        )
      }
      if (activeItem.id === 'submission-phases') {
        if (subView === 'paper-detail') {
          return (
            <ConferenceDetailView
              paperId={selectedPaperId}
              onBackToPortal={() => setSubView(null)}
              onNavigateToSubmit={() => {}}
            />
          )
        }
        return (
          <OrganizerSubmissionsView
            onSelectPaper={(pId) => {
              setSelectedPaperId(pId)
              setSubView('paper-detail')
            }}
          />
        )
      }
      // Fallback for other organizer items
      return (
        <div className="craft-surface p-8">
          <EmptyContentCard
            title={activeItem.label}
            subtitle="Phân hệ điều hành hội thảo đang được cấu hình dữ liệu thời gian thực."
          />
        </div>
      )
    }

    // Role === 'Author'
    if (role === 'Author') {
      if (activeItem.id === 'home') {
        if (subView === 'conference-detail') {
          return (
            <ConferenceDetailView
              paperId="VCAI-2026-0842"
              onBackToPortal={() => setSubView(null)}
              onNavigateToSubmit={() => {
                setSelectedItemId('new-submission')
                setSubView(null)
              }}
            />
          )
        }
        return (
          <AuthorPortalView
            onSelectConference={() => {
              setSubView('conference-detail')
            }}
            onNavigateToNewSubmission={() => {
              setSelectedItemId('new-submission')
              setSubView(null)
            }}
          />
        )
      }
      if (activeItem.id === 'new-submission') {
        return (
          <AuthorCreateSubmissionView
            onBackToPortal={() => {
              setSelectedItemId('home')
              setSubView(null)
            }}
          />
        )
      }
      if (activeItem.id === 'submissions') {
        return (
          <ConferenceDetailView
            paperId="VCAI-2026-0842"
            onBackToPortal={() => {
              setSelectedItemId('home')
              setSubView(null)
            }}
            onNavigateToSubmit={() => {
              setSelectedItemId('new-submission')
              setSubView(null)
            }}
          />
        )
      }
      // Fallback for other author items
      return (
        <div className="craft-surface p-8">
          <EmptyContentCard
            title={activeItem.label}
            subtitle="Cổng nghiên cứu tác giả đang đồng bộ dữ liệu bản thảo khoa học."
          />
        </div>
      )
    }

    return null
  }

  // Derive breadcrumb current text
  const currentBreadcrumbLabel =
    subView === 'create-partner'
      ? 'Cấp tài khoản Partner'
      : subView === 'paper-detail' || subView === 'conference-detail'
      ? 'Chi tiết Thẩm định VCAI 2026'
      : activeItem.label

  return (
    <div className="app-shell-layout">
      {/* Sidebar */}
      <Sidebar
        activeItemId={activeItem.id}
        onSelectItem={handleSelectItem}
      />

      {/* Main Workspace */}
      <div className="app-workspace">
        {/* Top Header */}
        <TopHeader />

        {/* Page Canvas */}
        <main className="app-page-canvas">
          {/* Breadcrumbs: Trang chủ / Section / Current Action */}
          <nav className="page-breadcrumbs" aria-label="Đường dẫn trang">
            <Home size={13} className="breadcrumb-home-icon" />
            <span className="breadcrumb-root">Trang chủ</span>
            <span className="breadcrumb-slash">/</span>
            <span className="breadcrumb-section">{meta.section}</span>
            <span className="breadcrumb-slash">/</span>
            <span className="breadcrumb-current">{currentBreadcrumbLabel}</span>
          </nav>

          {/* Active View Content */}
          <div className="w-full">
            {renderViewContent()}
          </div>

          {/* System Footer Bar */}
          <footer className="page-system-footer mt-10">
            <span className="footer-copyright">
              ConferenceAI - Nền tảng quản lý hội thảo khoa học chuẩn quốc tế
            </span>
            <span className="footer-meta">
              Thời gian tải: <span className="tabular-nums">{meta.loadTime}</span>
            </span>
          </footer>
        </main>
      </div>
    </div>
  )
}
