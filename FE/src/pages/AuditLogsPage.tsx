import React, { useCallback, useEffect, useRef, useState } from 'react'
import { History } from 'lucide-react'
import { auditLogsApi, type AuditLogDto } from '../api/auditLogsApi'
import { conferencesApi, type ConferenceDto } from '../api/conferencesApi'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../components/ui/ToastProvider'
import { ErrorStateBlock } from '../components/ui/ErrorStateBlock'
import { getApiErrorMessage } from '../types/apiResponse'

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

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="filter-bar-single-row">
          <div className="filter-inputs-group">
            <select
              className="filter-select-craft"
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
                  value={entityFilter}
                  onChange={(e) => setEntityFilter(e.target.value)}
                >
                  <option value="">Đối tượng: Tất cả</option>
                  <option value="Conference">Conference</option>
                  <option value="Topic">Topic</option>
                  <option value="Deadline">Deadline</option>
                  <option value="Paper">Paper</option>
                  <option value="ReviewAssignment">ReviewAssignment</option>
                  <option value="Review">Review</option>
                  <option value="Decision">Decision</option>
                  <option value="User">User</option>
                </select>
                <select
                  className="filter-select-craft"
                  value={actionFilter}
                  onChange={(e) => setActionFilter(e.target.value)}
                >
                  <option value="">Hành động: Tất cả</option>
                  <option value="Create">Create</option>
                  <option value="Update">Update</option>
                  <option value="Delete">Delete</option>
                  <option value="StatusChange">StatusChange</option>
                  <option value="Approve">Approve</option>
                  <option value="Reject">Reject</option>
                  <option value="Login">Login</option>
                  <option value="UpdateUserRoles">UpdateUserRoles</option>
                  <option value="ChangePassword">ChangePassword</option>
                  <option value="ResetPassword">ResetPassword</option>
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
        ) : (
          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>THỜI GIAN</th>
                  <th>NGƯỜI THỰC HIỆN</th>
                  <th>HÀNH ĐỘNG</th>
                  <th>ĐỐI TƯỢNG</th>
                  <th>CHI TIẾT</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                      Đang tải nhật ký kiểm toán...
                    </td>
                  </tr>
                ) : logs.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                      <div className="flex flex-col items-center gap-2">
                        <History size={22} color="#94A3B8" />
                        <span>Chưa có dữ liệu.</span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => (
                    <tr key={log.id}>
                      <td className="tabular-nums text-xs text-slate-600">
                        {new Date(log.createdAt).toLocaleString('vi-VN')}
                      </td>
                      <td className="font-mono-code text-xs">{log.actorEmail || 'Hệ thống'}</td>
                      <td>
                        <span className="badge badge-blue">{log.action}</span>
                      </td>
                      <td className="text-xs font-semibold text-slate-700">{log.entityName}</td>
                      <td className="text-slate-700">{log.details || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
