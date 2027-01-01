import React, { useCallback, useEffect, useRef, useState } from 'react'
import { auditLogsApi, type AuditLogDto } from '../api/auditLogsApi'
import { conferencesApi, type ConferenceDto } from '../api/conferencesApi'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../components/ui/ToastProvider'
import { ErrorStateBlock } from '../components/ui/ErrorStateBlock'
import { TableSkeleton } from '../components/ui/LoadingSkeleton'
import { EmptyContentCard } from '../components/EmptyContentCard'
import { getApiErrorMessage } from '../types/apiResponse'

const ENTITY_LABELS: Record<string, string> = {
  Conference: 'Hội thảo (Conference)',
  Topic: 'Chủ đề (Topic)',
  Deadline: 'Mốc thời hạn (Deadline)',
  Paper: 'Bài báo (Paper)',
  PaperVersion: 'Phiên bản bài báo',
  ReviewAssignment: 'Phân công phản biện',
  Review: 'Phiếu phản biện',
  Decision: 'Quyết định học thuật',
  ReviewerRequest: 'Yêu cầu Reviewer',
  User: 'Tài khoản người dùng',
}

const ACTION_LABELS: Record<string, string> = {
  Create: 'Tạo mới',
  Update: 'Cập nhật',
  Delete: 'Xóa',
  StatusChange: 'Đổi trạng thái',
  Approve: 'Phê duyệt',
  Reject: 'Từ chối',
  Login: 'Đăng nhập',
  UpdateUserRoles: 'Phân quyền người dùng',
  ChangePassword: 'Đổi mật khẩu',
  ResetPassword: 'Đặt lại mật khẩu',
}

export const AuditLogsPage: React.FC = () => {
  const { user } = useAuth()
  const toast = useToast()

  const isAdmin = (user?.roles ?? []).includes('Administrator')

  const [logs, setLogs] = useState<AuditLogDto[]>([])
  const [conferences, setConferences] = useState<ConferenceDto[]>([])
  const [selectedConferenceId, setSelectedConferenceId] = useState('')
  const [entityFilter, setEntityFilter] = useState('')
  const [actionFilter, setActionFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const requestSeqRef = useRef(0)

  const loadData = useCallback(async () => {
    const seq = ++requestSeqRef.current
    try {
      if (isAdmin && !selectedConferenceId) {
        const data = await auditLogsApi.getAll({
          entityName: entityFilter || undefined,
          action: actionFilter || undefined,
        })
        if (seq !== requestSeqRef.current) return
        setLogs(data)
        setLoadError(null)
      } else if (selectedConferenceId) {
        const data = await auditLogsApi.getByConference(selectedConferenceId)
        if (seq !== requestSeqRef.current) return
        setLogs(data)
        setLoadError(null)
      } else {
        const allConfs = await conferencesApi.getAll()
        if (seq !== requestSeqRef.current) return
        const ownedConfs = allConfs.filter((c) => c.createdBy === user?.id)
        setConferences(ownedConfs)
        if (ownedConfs.length > 0) {
          const data = await auditLogsApi.getByConference(ownedConfs[0].id)
          if (seq !== requestSeqRef.current) return
          setSelectedConferenceId(ownedConfs[0].id)
          setLogs(data)
          setLoadError(null)
        } else {
          setLogs([])
          setLoadError(null)
        }
      }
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
  }, [actionFilter, entityFilter, isAdmin, selectedConferenceId, toast, user?.id])

  const handleRetry = () => {
    setLoading(true)
    setLoadError(null)
    void loadData()
  }

  useEffect(() => {
    if (isAdmin) {
      conferencesApi
        .getAll()
        .then(setConferences)
        .catch(() => {})
    }
  }, [isAdmin])

  useEffect(() => {
    let active = true
    void Promise.resolve().then(() => {
      if (active) void loadData()
    })
    return () => {
      active = false
    }
  }, [loadData])

  return (
    <div className="page-container">
      <div className="view-header-bar">
        <div>
          <h1 className="view-title-main">Nhật ký Kiểm toán Hệ thống (Audit Logs)</h1>
          <p className="view-sub-text">
            Theo dõi lịch sử thao tác quản trị hội thảo, bài báo, phân công phản biện và phân quyền
          </p>
        </div>
      </div>

      <div className="card table-card">
        <div className="filter-bar-single-row">
          <div className="filter-inputs-group">
            <select
              className="filter-select-craft"
              aria-label="Lọc nhật ký theo hội thảo"
              value={selectedConferenceId}
              onChange={(e) => setSelectedConferenceId(e.target.value)}
            >
              {isAdmin && <option value="">Tất cả hệ thống</option>}
              {conferences.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.acronym} – {c.title}
                </option>
              ))}
            </select>

            {isAdmin && !selectedConferenceId && (
              <>
                <select
                  className="filter-select-craft"
                  aria-label="Lọc theo đối tượng tác động"
                  value={entityFilter}
                  onChange={(e) => setEntityFilter(e.target.value)}
                >
                  <option value="">Đối tượng: Tất cả</option>
                  <option value="Conference">Hội thảo (Conference)</option>
                  <option value="Topic">Chủ đề (Topic)</option>
                  <option value="Deadline">Mốc thời hạn (Deadline)</option>
                  <option value="Paper">Bài báo (Paper)</option>
                  <option value="ReviewAssignment">Phân công phản biện</option>
                  <option value="Review">Phiếu phản biện</option>
                  <option value="Decision">Quyết định học thuật</option>
                  <option value="User">Tài khoản người dùng</option>
                </select>
                <select
                  className="filter-select-craft"
                  aria-label="Lọc theo hành động"
                  value={actionFilter}
                  onChange={(e) => setActionFilter(e.target.value)}
                >
                  <option value="">Hành động: Tất cả</option>
                  <option value="Create">Tạo mới</option>
                  <option value="Update">Cập nhật</option>
                  <option value="Delete">Xóa</option>
                  <option value="StatusChange">Đổi trạng thái</option>
                  <option value="Approve">Phê duyệt</option>
                  <option value="Reject">Từ chối</option>
                  <option value="Login">Đăng nhập</option>
                  <option value="UpdateUserRoles">Phân quyền người dùng</option>
                  <option value="ChangePassword">Đổi mật khẩu</option>
                  <option value="ResetPassword">Đặt lại mật khẩu</option>
                </select>
              </>
            )}
          </div>
          <span className="filter-results-count tabular-nums">
            {loadError ? 'Lỗi tải dữ liệu' : `${logs.length} bản ghi`}
          </span>
        </div>

        {loadError ? (
          <ErrorStateBlock message={loadError} onRetry={handleRetry} />
        ) : loading ? (
          <TableSkeleton rows={6} columns={5} />
        ) : logs.length === 0 ? (
          <div className="table-empty-wrap">
            <EmptyContentCard
              title="Chưa có nhật ký kiểm toán"
              subtitle="Không tìm thấy bản ghi nhật ký nào phù hợp với phạm vi hội thảo hoặc bộ lọc đã chọn."
            />
          </div>
        ) : (
          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th className="table-col-numeric">THỜI GIAN</th>
                  <th>NGƯỜI THỰC HIỆN</th>
                  <th>HÀNH ĐỘNG</th>
                  <th>ĐỐI TƯỢNG</th>
                  <th>CHI TIẾT</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="table-col-numeric text-xs text-slate-600">
                      {new Date(log.createdAt).toLocaleString('vi-VN')}
                    </td>
                    <td className="font-mono-code text-xs">{log.actorEmail || 'Hệ thống'}</td>
                    <td>
                      <span className="badge badge-blue">
                        {ACTION_LABELS[log.action] ?? log.action}
                      </span>
                    </td>
                    <td className="text-xs font-semibold text-slate-700">
                      {ENTITY_LABELS[log.entityName] ?? log.entityName}
                    </td>
                    <td className="text-slate-700">{log.details || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
