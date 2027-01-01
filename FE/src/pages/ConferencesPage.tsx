import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Calendar,
  ExternalLink,
  MapPin,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import {
  conferencesApi,
  type ConferenceDto,
  type ConferenceStatusValue,
} from '../api/conferencesApi'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../components/ui/ToastProvider'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { ErrorStateBlock } from '../components/ui/ErrorStateBlock'
import { getConferenceStatusMeta } from '../utils/statusMeta'
import { getApiErrorMessage } from '../types/apiResponse'

export const ConferencesPage: React.FC = () => {
  const { user } = useAuth()
  const toast = useToast()

  const userRoles = user?.roles ?? []
  const canCreate =
    userRoles.includes('Administrator') || userRoles.includes('Organizer')

  const [conferences, setConferences] = useState<ConferenceDto[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const requestSeqRef = useRef(0)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')

  const [showCreateModal, setShowCreateModal] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<ConferenceDto | null>(null)
  const [deleting, setDeleting] = useState(false)

  const [title, setTitle] = useState('')
  const [acronym, setAcronym] = useState('')
  const [description, setDescription] = useState('')
  const [theme, setTheme] = useState('')
  const [location, setLocation] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [reviewCriteria, setReviewCriteria] = useState('')

  const fetchConferences = useCallback(async () => {
    const seq = ++requestSeqRef.current
    try {
      const statusParam =
        statusFilter === 'all' ? undefined : (Number(statusFilter) as ConferenceStatusValue)
      const data = await conferencesApi.getAll({
        status: statusParam,
        search: search.trim() || undefined,
      })
      if (seq !== requestSeqRef.current) return
      setConferences(data)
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
  }, [search, statusFilter, toast])

  const handleRetry = () => {
    setLoading(true)
    setLoadError(null)
    void fetchConferences()
  }

  useEffect(() => {
    let active = true
    void Promise.resolve().then(() => {
      if (active) void fetchConferences()
    })
    return () => {
      active = false
    }
  }, [fetchConferences])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      await conferencesApi.create({
        title: title.trim(),
        acronym: acronym.trim(),
        description: description.trim(),
        theme: theme.trim() || undefined,
        location: location.trim() || undefined,
        startDate: new Date(startDate).toISOString(),
        endDate: new Date(endDate).toISOString(),
        reviewCriteria: reviewCriteria.trim() || undefined,
      })
      toast.success('Đã tạo hội thảo mới thành công.')
      setShowCreateModal(false)
      setTitle('')
      setAcronym('')
      setDescription('')
      setTheme('')
      setLocation('')
      setStartDate('')
      setEndDate('')
      setReviewCriteria('')
      await fetchConferences()
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await conferencesApi.remove(deleteTarget.id)
      toast.success(`Đã xóa hội thảo ${deleteTarget.acronym}.`)
      setDeleteTarget(null)
      await fetchConferences()
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setDeleting(false)
    }
  }

  const canManageItem = (conf: ConferenceDto) =>
    userRoles.includes('Administrator') ||
    (userRoles.includes('Organizer') && conf.createdBy === user?.id)

  return (
    <div className="page-container">
      <div className="view-header-bar">
        <div>
          <h1 className="view-title-main">Danh sách Hội thảo Khoa học</h1>
          <p className="view-sub-text">
            Tra cứu thông tin hội thảo, chủ đề chuyên môn, mốc thời hạn và quản lý quy trình tổ chức
          </p>
        </div>
        {canCreate && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowCreateModal(true)}
          >
            <Plus size={16} />
            <span>Tạo hội thảo mới</span>
          </button>
        )}
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="filter-bar-single-row">
          <div className="filter-inputs-group">
            <div className="filter-search-box">
              <Search size={14} className="filter-search-icon" />
              <input
                type="text"
                className="filter-search-input"
                placeholder="Tìm theo tên hoặc acronym..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              className="filter-select-craft"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">Trạng thái: Tất cả</option>
              <option value="1">Bản nháp</option>
              <option value="2">Đang mở nhận bài</option>
              <option value="3">Đã đóng nhận bài</option>
              <option value="4">Đang phản biện</option>
              <option value="5">Hoàn tất</option>
              <option value="6">Lưu trữ</option>
            </select>
          </div>
          <span className="filter-results-count tabular-nums">
            {loadError ? 'Lỗi tải dữ liệu' : `${conferences.length} hội thảo`}
          </span>
        </div>

        {loadError ? (
          <ErrorStateBlock message={loadError} onRetry={handleRetry} />
        ) : (
          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>ACRONYM</th>
                  <th>TÊN HỘI THẢO</th>
                  <th>THỜI GIAN</th>
                  <th>ĐỊA ĐIỂM</th>
                  <th>CHỦ ĐỀ / MỐC HẠN</th>
                  <th>TRẠNG THÁI</th>
                  <th>HÀNH ĐỘNG</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                      Đang tải danh sách hội thảo...
                    </td>
                  </tr>
                ) : conferences.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                      Chưa có dữ liệu.
                    </td>
                  </tr>
                ) : (
                conferences.map((conf) => {
                  const statusMeta = getConferenceStatusMeta(conf.status)
                  return (
                    <tr key={conf.id}>
                      <td className="font-mono-code" style={{ fontWeight: 700, color: 'var(--primary)', whiteSpace: 'nowrap' }}>
                        {conf.acronym}
                      </td>
                      <td style={{ maxWidth: '320px' }}>
                        <Link
                          to={`/conferences/${conf.id}`}
                          className="hover-underline"
                          style={{ fontWeight: 600, color: 'var(--text-main)', textDecoration: 'none' }}
                        >
                          {conf.title}
                        </Link>
                        <div className="text-xs text-slate-500 line-clamp-2 mt-0.5">
                          {conf.description}
                        </div>
                      </td>
                      <td className="tabular-nums text-xs text-slate-600">
                        <div className="flex items-center gap-1">
                          <Calendar size={12} />
                          <span>
                            {new Date(conf.startDate).toLocaleDateString('vi-VN')} –{' '}
                            {new Date(conf.endDate).toLocaleDateString('vi-VN')}
                          </span>
                        </div>
                      </td>
                      <td className="text-xs text-slate-600">
                        {conf.location ? (
                          <span className="flex items-center gap-1">
                            <MapPin size={12} />
                            <span>{conf.location}</span>
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="tabular-nums text-xs text-slate-600">
                        {conf.topics.length} chủ đề · {conf.deadlines.length} mốc hạn
                      </td>
                      <td>
                        <span className={`badge ${statusMeta.badgeClass}`}>
                          {statusMeta.label}
                        </span>
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                          <Link
                            to={`/conferences/${conf.id}`}
                            className="btn btn-secondary btn-sm"
                          >
                            <ExternalLink size={13} />
                            <span>Chi tiết</span>
                          </Link>
                          {canManageItem(conf) && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              style={{ color: '#DC2626' }}
                              onClick={() => setDeleteTarget(conf)}
                              title="Xóa hội thảo"
                            >
                              <Trash2 size={13} />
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

      {showCreateModal && (
        <div className="ui-dialog-overlay" onClick={() => !submitting && setShowCreateModal(false)}>
          <div
            className="ui-dialog-panel"
            style={{ maxWidth: '620px', maxHeight: '90vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="ui-dialog-header">
              <h3 className="ui-dialog-title">Tạo hội thảo khoa học mới</h3>
              <button
                type="button"
                className="ui-dialog-close"
                onClick={() => setShowCreateModal(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <div className="settings-form-grid">
                <div>
                  <label className="auth-form-label">Tên hội thảo *</label>
                  <input
                    type="text"
                    required
                    className="enterprise-input w-full p-2.5 mt-1"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="VD: International Conference on AI 2026"
                  />
                </div>
                <div>
                  <label className="auth-form-label">Acronym *</label>
                  <input
                    type="text"
                    required
                    className="enterprise-input w-full p-2.5 mt-1 font-mono-code"
                    value={acronym}
                    onChange={(e) => setAcronym(e.target.value)}
                    placeholder="VD: ICAI2026"
                  />
                </div>
                <div>
                  <label className="auth-form-label">Ngày bắt đầu *</label>
                  <input
                    type="datetime-local"
                    required
                    className="enterprise-input w-full p-2.5 mt-1"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                  />
                </div>
                <div>
                  <label className="auth-form-label">Ngày kết thúc *</label>
                  <input
                    type="datetime-local"
                    required
                    className="enterprise-input w-full p-2.5 mt-1"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                  />
                </div>
                <div>
                  <label className="auth-form-label">Chủ đề chính (Theme)</label>
                  <input
                    type="text"
                    className="enterprise-input w-full p-2.5 mt-1"
                    value={theme}
                    onChange={(e) => setTheme(e.target.value)}
                  />
                </div>
                <div>
                  <label className="auth-form-label">Địa điểm</label>
                  <input
                    type="text"
                    className="enterprise-input w-full p-2.5 mt-1"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Hanoi, Vietnam"
                  />
                </div>
              </div>

              <div>
                <label className="auth-form-label">Mô tả hội thảo *</label>
                <textarea
                  required
                  rows={3}
                  className="enterprise-input w-full p-2.5 mt-1"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div>
                <label className="auth-form-label">Tiêu chí phản biện</label>
                <textarea
                  rows={3}
                  className="enterprise-input w-full p-2.5 mt-1"
                  value={reviewCriteria}
                  onChange={(e) => setReviewCriteria(e.target.value)}
                  placeholder="Nhập các tiêu chí chấm điểm phản biện..."
                />
              </div>

              <div className="ui-dialog-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={submitting}
                  onClick={() => setShowCreateModal(false)}
                >
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Đang tạo...' : 'Tạo hội thảo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={!!deleteTarget}
        title="Xác nhận xóa hội thảo"
        message={`Bạn có chắc chắn muốn xóa hội thảo ${deleteTarget?.acronym ?? ''} (${deleteTarget?.title ?? ''})?`}
        confirmLabel="Xóa hội thảo"
        variant="danger"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
