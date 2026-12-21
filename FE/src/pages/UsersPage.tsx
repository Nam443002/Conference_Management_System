import React, { useCallback, useEffect, useRef, useState } from 'react'
import { CheckCircle2, Clock, Eye, Lock, Search, Shield, Unlock, Users, X } from 'lucide-react'
import { usersApi, type ManagedUserDto } from '../api/usersApi'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../components/ui/ToastProvider'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { ErrorStateBlock } from '../components/ui/ErrorStateBlock'
import { getApiErrorMessage } from '../types/apiResponse'

const ALL_SYSTEM_ROLES = ['Administrator', 'Organizer', 'Reviewer', 'Author'] as const

function getUserStatusBadge(status: number) {
  switch (status) {
    case 1:
      return <span className="badge badge-amber">Chờ xác minh</span>
    case 2:
      return <span className="badge badge-green">Hoạt động</span>
    case 3:
      return <span className="badge badge-red">Đã khóa</span>
    case 4:
      return <span className="badge badge-gray">Ngừng hoạt động</span>
    default:
      return <span className="badge badge-gray">Không rõ</span>
  }
}

export const UsersPage: React.FC = () => {
  const { user: currentUser } = useAuth()
  const toast = useToast()

  const [users, setUsers] = useState<ManagedUserDto[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const requestSeqRef = useRef(0)
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('all')

  const [detailUser, setDetailUser] = useState<ManagedUserDto | null>(null)
  const [roleEditUser, setRoleEditUser] = useState<ManagedUserDto | null>(null)
  const [selectedRoles, setSelectedRoles] = useState<string[]>([])
  const [savingRoles, setSavingRoles] = useState(false)

  const [lockTarget, setLockTarget] = useState<{
    user: ManagedUserDto
    lock: boolean
  } | null>(null)
  const [processingLock, setProcessingLock] = useState(false)

  const loadUsers = useCallback(async () => {
    const seq = ++requestSeqRef.current
    try {
      const data = await usersApi.getAll()
      if (seq !== requestSeqRef.current) return
      setUsers(data)
      setLoadError(null)
    } catch (err) {
      if (seq !== requestSeqRef.current) return
      const msg = getApiErrorMessage(err)
      setLoadError(msg)
      toast.error(msg)
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false)
      }
    }
  }, [toast])

  const handleRetry = () => {
    setLoading(true)
    setLoadError(null)
    void loadUsers()
  }

  useEffect(() => {
    let active = true
    void Promise.resolve().then(() => {
      if (active) void loadUsers()
    })
    return () => {
      active = false
    }
  }, [loadUsers])

  const totalCount = users.length
  const activeCount = users.filter((u) => u.status === 2).length
  const lockedCount = users.filter((u) => u.status === 3).length
  const pendingCount = users.filter((u) => u.status === 1).length

  const filteredUsers = users.filter((u) => {
    const q = search.trim().toLowerCase()
    const matchSearch =
      !q ||
      u.fullName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.organization.toLowerCase().includes(q)
    const matchRole =
      roleFilter === 'all' || u.roles.some((r) => r.toLowerCase() === roleFilter.toLowerCase())
    return matchSearch && matchRole
  })

  const handleOpenDetail = async (id: string) => {
    try {
      const detail = await usersApi.getById(id)
      setDetailUser(detail)
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    }
  }

  const handleConfirmLockToggle = async () => {
    if (!lockTarget) return
    setProcessingLock(true)
    try {
      if (lockTarget.lock) {
        await usersApi.lock(lockTarget.user.id)
        toast.success(`Đã khóa tài khoản ${lockTarget.user.email}.`)
      } else {
        await usersApi.unlock(lockTarget.user.id)
        toast.success(`Đã mở khóa tài khoản ${lockTarget.user.email}.`)
      }
      setLockTarget(null)
      await loadUsers()
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setProcessingLock(false)
    }
  }

  const handleSaveRoles = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!roleEditUser) return
    if (selectedRoles.length === 0) {
      toast.warning('Phải chọn ít nhất một vai trò cho tài khoản.')
      return
    }
    setSavingRoles(true)
    try {
      await usersApi.updateRoles(roleEditUser.id, selectedRoles)
      toast.success(`Đã cập nhật vai trò cho ${roleEditUser.email}.`)
      setRoleEditUser(null)
      await loadUsers()
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setSavingRoles(false)
    }
  }

  return (
    <div className="page-container">
      <div className="view-header-bar">
        <div>
          <h1 className="view-title-main">Quản lý Tài khoản Người dùng</h1>
          <p className="view-sub-text">
            Quản trị danh sách tài khoản, phân quyền vai trò và trạng thái khóa/mở khóa
          </p>
        </div>
      </div>

      <div className="stat-grid-4">
        <div className="stat-card">
          <div className="stat-card-info">
            <span className="stat-card-label">Tổng tài khoản</span>
            <span className="stat-card-value">{loading ? '—' : totalCount}</span>
          </div>
          <div className="stat-card-icon blue">
            <Users size={24} />
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-card-info">
            <span className="stat-card-label">Đang hoạt động</span>
            <span className="stat-card-value">{loading ? '—' : activeCount}</span>
          </div>
          <div className="stat-card-icon green">
            <CheckCircle2 size={24} />
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-card-info">
            <span className="stat-card-label">Đang bị khóa</span>
            <span className="stat-card-value">{loading ? '—' : lockedCount}</span>
          </div>
          <div className="stat-card-icon amber">
            <Lock size={24} />
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-card-info">
            <span className="stat-card-label">Chờ xác minh email</span>
            <span className="stat-card-value">{loading ? '—' : pendingCount}</span>
          </div>
          <div className="stat-card-icon purple">
            <Clock size={24} />
          </div>
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="filter-bar-single-row">
          <div className="filter-inputs-group">
            <div className="filter-search-box">
              <Search size={14} className="filter-search-icon" />
              <input
                type="text"
                className="filter-search-input"
                placeholder="Tìm theo họ tên, email, đơn vị..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              className="filter-select-craft"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
            >
              <option value="all">Vai trò: Tất cả</option>
              {ALL_SYSTEM_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <span className="filter-results-count tabular-nums">
            {loadError ? 'Lỗi tải dữ liệu' : `${filteredUsers.length} tài khoản`}
          </span>
        </div>

        {loadError ? (
          <ErrorStateBlock message={loadError} onRetry={handleRetry} />
        ) : (
          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>HỌ VÀ TÊN</th>
                  <th>EMAIL</th>
                  <th>ĐƠN VỊ CÔNG TÁC</th>
                  <th>VAI TRÒ</th>
                  <th>TRẠNG THÁI</th>
                  <th>HÀNH ĐỘNG</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                      Đang tải danh sách tài khoản...
                    </td>
                  </tr>
                ) : filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                      Chưa có dữ liệu.
                    </td>
                  </tr>
                ) : (
                filteredUsers.map((u) => {
                  const isSelf = u.id === currentUser?.id
                  const isLocked = u.status === 3
                  return (
                    <tr key={u.id}>
                      <td style={{ fontWeight: 600 }}>{u.fullName}</td>
                      <td className="font-mono-code text-xs text-slate-600">{u.email}</td>
                      <td className="text-slate-600">
                        {u.organization} ({u.country})
                      </td>
                      <td>
                        <div className="flex flex-wrap gap-1">
                          {u.roles.map((r) => (
                            <span key={r} className="badge badge-blue">
                              {r}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td>{getUserStatusBadge(u.status)}</td>
                      <td>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleOpenDetail(u.id)}
                          >
                            <Eye size={13} />
                            <span>Chi tiết</span>
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => {
                              setRoleEditUser(u)
                              setSelectedRoles(u.roles)
                            }}
                          >
                            <Shield size={13} />
                            <span>Phân quyền</span>
                          </button>
                          {!isSelf && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              style={{ color: isLocked ? '#16A34A' : '#DC2626' }}
                              onClick={() => setLockTarget({ user: u, lock: !isLocked })}
                            >
                              {isLocked ? <Unlock size={13} /> : <Lock size={13} />}
                              <span>{isLocked ? 'Mở khóa' : 'Khóa'}</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
        )}
      </div>

      {/* User Detail Modal */}
      {detailUser && (
        <div className="ui-dialog-overlay" onClick={() => setDetailUser(null)}>
          <div className="ui-dialog-panel" onClick={(e) => e.stopPropagation()}>
            <div className="ui-dialog-header">
              <h3 className="ui-dialog-title">Chi tiết tài khoản</h3>
              <button
                type="button"
                className="ui-dialog-close"
                onClick={() => setDetailUser(null)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="space-y-2 text-sm text-slate-700">
              <div><strong>Họ tên:</strong> {detailUser.fullName}</div>
              <div><strong>Email:</strong> {detailUser.email}</div>
              <div><strong>Đơn vị:</strong> {detailUser.organization} – {detailUser.country}</div>
              <div><strong>Học hàm / Học vị:</strong> {detailUser.academicTitle || '—'}</div>
              <div><strong>Khoa / Phòng ban:</strong> {detailUser.department || '—'}</div>
              <div><strong>Lĩnh vực:</strong> {detailUser.researchFields || '—'}</div>
              <div><strong>ORCID:</strong> {detailUser.orcid || '—'}</div>
              <div>
                <strong>Đăng nhập gần nhất:</strong>{' '}
                {detailUser.lastLoginAt
                  ? new Date(detailUser.lastLoginAt).toLocaleString('vi-VN')
                  : 'Chưa đăng nhập'}
              </div>
            </div>
            <div className="ui-dialog-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setDetailUser(null)}
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Update Roles Modal */}
      {roleEditUser && (
        <div className="ui-dialog-overlay" onClick={() => !savingRoles && setRoleEditUser(null)}>
          <div className="ui-dialog-panel" onClick={(e) => e.stopPropagation()}>
            <div className="ui-dialog-header">
              <h3 className="ui-dialog-title">Cập nhật vai trò: {roleEditUser.fullName}</h3>
              <button
                type="button"
                className="ui-dialog-close"
                onClick={() => setRoleEditUser(null)}
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveRoles} className="space-y-3">
              {ALL_SYSTEM_ROLES.map((role) => {
                const checked = selectedRoles.includes(role)
                return (
                  <label
                    key={role}
                    className="flex items-center gap-2.5 p-2.5 rounded-lg border border-slate-200 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedRoles([...selectedRoles, role])
                        } else {
                          setSelectedRoles(selectedRoles.filter((r) => r !== role))
                        }
                      }}
                    />
                    <span className="font-semibold text-sm text-slate-800">{role}</span>
                  </label>
                )
              })}

              <div className="ui-dialog-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={savingRoles}
                  onClick={() => setRoleEditUser(null)}
                >
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingRoles}>
                  {savingRoles ? 'Đang lưu...' : 'Lưu vai trò'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={!!lockTarget}
        title={lockTarget?.lock ? 'Xác nhận khóa tài khoản' : 'Xác nhận mở khóa tài khoản'}
        message={
          lockTarget?.lock
            ? `Tài khoản ${lockTarget.user.email} sẽ không thể đăng nhập sau khi bị khóa.`
            : `Mở khóa tài khoản ${lockTarget?.user.email}?`
        }
        confirmLabel={lockTarget?.lock ? 'Khóa tài khoản' : 'Mở khóa'}
        variant={lockTarget?.lock ? 'danger' : 'primary'}
        loading={processingLock}
        onConfirm={handleConfirmLockToggle}
        onCancel={() => setLockTarget(null)}
      />
    </div>
  )
}
