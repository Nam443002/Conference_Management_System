import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Calendar,
  Edit3,
  ExternalLink,
  MapPin,
  Plus,
  Search,
  Trash2,
} from 'lucide-react'
import {
  conferencesApi,
  type ConferenceDto,
  type ConferenceStatusValue,
  type CreateConferencePayload,
} from '../api/conferencesApi'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../components/ui/ToastProvider'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { ConferenceFormModal } from '../components/ConferenceFormModal'
import { ErrorStateBlock } from '../components/ui/ErrorStateBlock'
import { TableSkeleton } from '../components/ui/LoadingSkeleton'
import { EmptyContentCard } from '../components/EmptyContentCard'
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
  const [editingConference, setEditingConference] = useState<ConferenceDto | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<ConferenceDto | null>(null)
  const [deleting, setDeleting] = useState(false)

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

  const handleSaveConference = async (payload: CreateConferencePayload) => {
    if (editingConference) {
      await conferencesApi.update(editingConference.id, payload)
      toast.success(`Đã cập nhật hội thảo ${payload.acronym} thành công.`)
      setEditingConference(null)
    } else {
      await conferencesApi.create(payload)
      toast.success('Đã tạo hội thảo mới thành công.')
      setShowCreateModal(false)
    }
    await fetchConferences()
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
            <Plus size={16} aria-hidden="true" />
            <span>Tạo hội thảo mới</span>
          </button>
        )}
      </div>

      <div className="card table-card">
        <div className="filter-bar-single-row">
          <div className="filter-inputs-group">
            <div className="filter-search-box">
              <Search size={14} className="filter-search-icon" aria-hidden="true" />
              <input
                type="text"
                className="filter-search-input"
                placeholder="Tìm theo tên hoặc tên viết tắt (Acronym)..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Tìm kiếm hội thảo"
              />
            </div>

            <select
              className="filter-select-craft"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Lọc theo trạng thái hội thảo"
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
        ) : loading ? (
          <TableSkeleton rows={5} columns={6} />
        ) : conferences.length === 0 ? (
          <div className="table-empty-wrap">
            <EmptyContentCard
              title="Chưa có hội thảo phù hợp"
              subtitle="Thử thay đổi từ khóa hoặc bộ lọc trạng thái, hoặc tạo hội thảo mới nếu bạn thuộc Ban tổ chức."
            />
          </div>
        ) : (
          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>TÊN VIẾT TẮT (ACRONYM)</th>
                  <th>TÊN HỘI THẢO</th>
                  <th>THỜI GIAN</th>
                  <th>ĐỊA ĐIỂM</th>
                  <th className="table-col-numeric">CHỦ ĐỀ / MỐC HẠN</th>
                  <th>TRẠNG THÁI</th>
                  <th className="table-col-actions">HÀNH ĐỘNG</th>
                </tr>
              </thead>
              <tbody>
                {conferences.map((conf) => {
                  const statusMeta = getConferenceStatusMeta(conf.status)
                  return (
                    <tr key={conf.id}>
                      <td>
                        <Link to={`/conferences/${conf.id}`} className="table-code-link">
                          {conf.acronym}
                        </Link>
                      </td>
                      <td style={{ maxWidth: '320px' }}>
                        <Link to={`/conferences/${conf.id}`} className="table-title-link">
                          {conf.title}
                        </Link>
                        <div className="activity-row-meta line-clamp-2 mt-0.5">
                          {conf.description}
                        </div>
                      </td>
                      <td className="tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          <Calendar size={12} aria-hidden="true" />
                          <span>
                            {new Date(conf.startDate).toLocaleDateString('vi-VN')} –{' '}
                            {new Date(conf.endDate).toLocaleDateString('vi-VN')}
                          </span>
                        </div>
                      </td>
                      <td className="text-xs text-slate-600">
                        {conf.location ? (
                          <span className="flex items-center gap-1">
                            <MapPin size={12} aria-hidden="true" />
                            <span>{conf.location}</span>
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="table-col-numeric activity-row-meta">
                        {conf.topics.length} chủ đề · {conf.deadlines.length} mốc hạn
                      </td>
                      <td>
                        <span className={`badge ${statusMeta.badgeClass}`}>
                          {statusMeta.label}
                        </span>
                      </td>
                      <td className="table-col-actions">
                        <div className="table-actions-row">
                          <Link
                            to={`/conferences/${conf.id}`}
                            className="btn btn-secondary btn-sm"
                          >
                            <ExternalLink size={13} aria-hidden="true" />
                            <span>Chi tiết</span>
                          </Link>
                          {canManageItem(conf) && (
                            <>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => setEditingConference(conf)}
                                title="Chỉnh sửa hội thảo"
                                aria-label={`Chỉnh sửa hội thảo ${conf.acronym}`}
                              >
                                <Edit3 size={13} aria-hidden="true" />
                                <span>Sửa</span>
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm btn-danger-outline"
                                onClick={() => setDeleteTarget(conf)}
                                title="Xóa hội thảo"
                                aria-label={`Xóa hội thảo ${conf.acronym}`}
                              >
                                <Trash2 size={13} aria-hidden="true" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConferenceFormModal
        isOpen={showCreateModal || Boolean(editingConference)}
        mode={editingConference ? 'edit' : 'create'}
        initialConference={editingConference}
        existingAcronyms={conferences.map((c) => ({ id: c.id, acronym: c.acronym }))}
        onClose={() => {
          setShowCreateModal(false)
          setEditingConference(null)
        }}
        onSubmit={handleSaveConference}
      />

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
