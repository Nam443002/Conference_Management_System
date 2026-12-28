import React, { useState } from 'react'
import { Search, UserPlus, Filter, Edit, Lock, Unlock } from 'lucide-react'
import { useToast } from '../../components/ui/ToastProvider'

interface AdminAccountsViewProps {
  onNavigateToCreatePartner?: () => void
}

interface UserAccountRow {
  id: string
  name: string
  email: string
  org: string
  role: string
  status: 'active' | 'locked'
  createdAt: string
}

const mockAccounts: UserAccountRow[] = [
  {
    id: 'usr-1',
    name: 'GS. Lê Hoàng Nam',
    email: 'nam.lh@huce.edu.vn',
    org: 'Đại học Xây dựng Hà Nội',
    role: 'Partner Owner',
    status: 'active',
    createdAt: '12/01/2026',
  },
  {
    id: 'usr-2',
    name: 'TS. Trần Minh Tuấn',
    email: 'tuan.tm@huce.edu.vn',
    org: 'Đại học Xây dựng Hà Nội',
    role: 'Tác giả (Author)',
    status: 'active',
    createdAt: '18/02/2026',
  },
  {
    id: 'usr-3',
    name: 'PGS. TS. Nguyễn Đức Huy',
    email: 'huynd@vast.vn',
    org: 'Viện Hàn lâm KH&CN VN',
    role: 'Phản biện viên',
    status: 'active',
    createdAt: '04/03/2026',
  },
  {
    id: 'usr-4',
    name: 'Phạm Văn Hùng',
    email: 'hung.pv@guest.vn',
    org: 'Tự do',
    role: 'Độc giả (User)',
    status: 'locked',
    createdAt: '22/04/2026',
  },
]

export const AdminAccountsView: React.FC<AdminAccountsViewProps> = ({
  onNavigateToCreatePartner,
}) => {
  const toast = useToast()
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedRole, setSelectedRole] = useState('all')
  const [selectedStatus, setSelectedStatus] = useState('all')
  const [accounts, setAccounts] = useState<UserAccountRow[]>(mockAccounts)

  const toggleLockUser = (userId: string) => {
    setAccounts((prev) =>
      prev.map((acc) =>
        acc.id === userId
          ? {
              ...acc,
              status: acc.status === 'active' ? 'locked' : 'active',
            }
          : acc
      )
    )
  }

  const filteredAccounts = accounts.filter((acc) => {
    const matchesSearch =
      acc.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      acc.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      acc.org.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesRole =
      selectedRole === 'all' ||
      (selectedRole === 'partner' && acc.role.includes('Partner')) ||
      (selectedRole === 'author' && acc.role.includes('Tác giả')) ||
      (selectedRole === 'reviewer' && acc.role.includes('Phản biện'))
    const matchesStatus =
      selectedStatus === 'all' || acc.status === selectedStatus
    return matchesSearch && matchesRole && matchesStatus
  })

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="view-header-bar">
        <div>
          <h1 className="view-title-main">Quản lý Tài khoản & Phân quyền</h1>
          <p className="view-sub-text">
            Tìm kiếm, lọc vai trò, cấp tài khoản Partner và quản lý khóa/mở.
          </p>
        </div>
        <div className="view-header-actions">
          {onNavigateToCreatePartner && (
            <button
              type="button"
              className="btn-primary-craft"
              onClick={onNavigateToCreatePartner}
            >
              <UserPlus size={14} />
              <span>+ Tạo tài khoản Partner</span>
            </button>
          )}
        </div>
      </div>

      {/* Table Container */}
      <div className="craft-surface overflow-hidden">
        {/* Single-row Compact Filter Bar */}
        <div className="filter-bar-single-row">
          <div className="filter-inputs-group">
            {/* Search Input with Icon */}
            <div className="filter-search-box">
              <Search size={14} className="filter-search-icon" />
              <input
                type="text"
                placeholder="Tìm theo tên, email, tổ chức..."
                className="filter-search-input"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            {/* Dropdown Role */}
            <select
              className="filter-select-craft"
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value)}
            >
              <option value="all">Tất cả vai trò</option>
              <option value="partner">Partner Owner</option>
              <option value="author">Tác giả (Author)</option>
              <option value="reviewer">Phản biện viên (Reviewer)</option>
            </select>

            {/* Dropdown Status */}
            <select
              className="filter-select-craft"
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="active">Hoạt động</option>
              <option value="locked">Tạm khóa</option>
            </select>

            {/* Filter Action */}
            <button type="button" className="btn-secondary-craft">
              <Filter size={13} />
              <span>Lọc</span>
            </button>
          </div>

          <div className="filter-results-count tabular-nums">
            Hiển thị{' '}
            <strong className="text-slate-800 tabular-nums">
              {filteredAccounts.length}
            </strong>{' '}
            trên{' '}
            <strong className="text-slate-800 tabular-nums">2,840</strong> tài
            khoản
          </div>
        </div>

        {/* Airy Table with 52px Row Height & 6px Status Dots */}
        <div className="craft-table-container">
          <table className="craft-table">
            <thead className="craft-table-head">
              <tr>
                <th className="pl-5">Họ và tên</th>
                <th>Email liên hệ</th>
                <th>Đơn vị công tác</th>
                <th>Vai trò</th>
                <th>Trạng thái (Pill + Dot 6px)</th>
                <th className="tabular-nums">Ngày tạo</th>
                <th className="pr-5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filteredAccounts.map((acc) => (
                <tr
                  key={acc.id}
                  className={`craft-table-row ${
                    acc.status === 'locked' ? 'bg-rose-50/20' : ''
                  }`}
                >
                  <td className="craft-table-cell pl-5 craft-table-cell-bold">
                    {acc.name}
                  </td>
                  <td className="craft-table-cell font-mono-code text-slate-600">
                    {acc.email}
                  </td>
                  <td className="craft-table-cell text-slate-700">{acc.org}</td>
                  <td className="craft-table-cell font-medium text-slate-800">
                    {acc.role}
                  </td>
                  <td className="craft-table-cell">
                    {acc.status === 'active' ? (
                      <span className="craft-status-pill pill-emerald">
                        <span className="status-dot-6px" />
                        <span>Hoạt động</span>
                      </span>
                    ) : (
                      <span className="craft-status-pill pill-rose">
                        <span className="status-dot-6px" />
                        <span>Tạm khóa</span>
                      </span>
                    )}
                  </td>
                  <td className="craft-table-cell tabular-nums text-slate-500">
                    {acc.createdAt}
                  </td>
                  <td className="craft-table-cell pr-5 text-right">
                    <div className="inline-flex items-center gap-1.5 justify-end">
                      <button
                        type="button"
                        className="btn-secondary-craft py-1 px-2.5 text-[11px]"
                        onClick={() => toast.info('Chức năng hiện chưa khả dụng.')}
                      >
                        <Edit size={12} />
                        <span>Sửa</span>
                      </button>
                      <button
                        type="button"
                        className={`py-1 px-2.5 rounded-lg text-[11px] font-semibold border transition-colors inline-flex items-center gap-1 ${
                          acc.status === 'active'
                            ? 'border-rose-200 text-rose-700 bg-white hover:bg-rose-50'
                            : 'border-emerald-200 text-emerald-800 bg-emerald-50 hover:bg-emerald-100'
                        }`}
                        onClick={() => toggleLockUser(acc.id)}
                      >
                        {acc.status === 'active' ? (
                          <>
                            <Lock size={12} />
                            <span>Khóa</span>
                          </>
                        ) : (
                          <>
                            <Unlock size={12} />
                            <span>Mở khóa</span>
                          </>
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Table Footer Pagination */}
        <div className="p-3.5 border-t border-slate-100 bg-[#f8fafc] flex items-center justify-between text-xs text-slate-500">
          <span className="tabular-nums">Trang 1 / 71</span>
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              disabled
              className="px-2.5 py-1 rounded border border-slate-200 bg-white text-slate-300 text-[11px] font-semibold cursor-not-allowed"
            >
              ← Trước
            </button>
            <button
              type="button"
              className="px-2.5 py-1 rounded bg-[#1e40af] text-white text-[11px] font-semibold"
            >
              1
            </button>
            <button
              type="button"
              className="px-2.5 py-1 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[11px] font-semibold"
            >
              2
            </button>
            <button
              type="button"
              className="px-2.5 py-1 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[11px] font-semibold"
            >
              Sau →
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

