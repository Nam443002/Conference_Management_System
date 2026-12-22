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
import { TableSkeleton } from '../components/ui/LoadingSkeleton'
import { FieldError } from '../components/ui/FieldError'
import { EmptyContentCard } from '../components/EmptyContentCard'
import { getConferenceStatusMeta } from '../utils/statusMeta'
import { getApiErrorMessage } from '../types/apiResponse'
import {
  BE_LIMITS,
  focusFirstErrorField,
  hasAnyError,
  mapServerValidationErrors,
  validateAcronym,
  validateDateOrder,
  validateLength,
  validateRequired,
} from '../utils/validation'

type ConferenceFormErrors = {
  title?: string | null
  acronym?: string | null
  startDate?: string | null
  endDate?: string | null
  theme?: string | null
  location?: string | null
  description?: string | null
  reviewCriteria?: string | null
}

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
  const [formErrors, setFormErrors] = useState<ConferenceFormErrors>({})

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

  const validateCreateField = (
    field: keyof ConferenceFormErrors,
    overrideVal?: string,
  ): string | null => {
    switch (field) {
      case 'title': {
        const val = overrideVal ?? title
        return (
          validateRequired(val, 'tên hội thảo') ??
          validateLength(val, 'Tên hội thảo', { max: BE_LIMITS.CONFERENCE_TITLE_MAX })
        )
      }
      case 'acronym': {
        const val = overrideVal ?? acronym
        const baseErr = validateAcronym(val)
        if (baseErr) return baseErr
        const normalized = val.trim().toUpperCase()
        if (conferences.some((c) => c.acronym.toUpperCase() === normalized)) {
          return `Acronym "${val.trim()}" đã tồn tại trong danh sách hội thảo.`
        }
        return null
      }
      case 'startDate':
        return validateRequired(overrideVal ?? startDate, 'ngày bắt đầu')
      case 'endDate': {
        const endVal = overrideVal ?? endDate
        return (
          validateRequired(endVal, 'ngày kết thúc') ??
          validateDateOrder(startDate, endVal, {
            startLabel: 'Ngày bắt đầu',
            endLabel: 'Ngày kết thúc',
          })
        )
      }
      case 'theme':
        return validateLength(overrideVal ?? theme, 'Chủ đề chính', {
          max: BE_LIMITS.CONFERENCE_THEME_MAX,
        })
      case 'location':
        return validateLength(overrideVal ?? location, 'Địa điểm', {
          max: BE_LIMITS.CONFERENCE_LOCATION_MAX,
        })
      case 'description': {
        const val = overrideVal ?? description
        return (
          validateRequired(val, 'mô tả hội thảo') ??
          validateLength(val, 'Mô tả hội thảo', { max: BE_LIMITS.CONFERENCE_DESCRIPTION_MAX })
        )
      }
      case 'reviewCriteria':
        return validateLength(overrideVal ?? reviewCriteria, 'Tiêu chí phản biện', {
          max: BE_LIMITS.CONFERENCE_CRITERIA_MAX,
        })
    }
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()

    const nextErrors: ConferenceFormErrors = {
      title: validateCreateField('title'),
      acronym: validateCreateField('acronym'),
      startDate: validateCreateField('startDate'),
      endDate: validateCreateField('endDate'),
      theme: validateCreateField('theme'),
      location: validateCreateField('location'),
      description: validateCreateField('description'),
      reviewCriteria: validateCreateField('reviewCriteria'),
    }
    setFormErrors(nextErrors)
    if (hasAnyError(nextErrors)) {
      focusFirstErrorField(nextErrors, [
        { field: 'title', id: 'conf-title' },
        { field: 'acronym', id: 'conf-acronym' },
        { field: 'startDate', id: 'conf-start-date' },
        { field: 'endDate', id: 'conf-end-date' },
        { field: 'theme', id: 'conf-theme' },
        { field: 'location', id: 'conf-location' },
        { field: 'description', id: 'conf-description' },
        { field: 'reviewCriteria', id: 'conf-criteria' },
      ])
      return
    }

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
      setFormErrors({})
      await fetchConferences()
    } catch (err) {
      const serverErrors = mapServerValidationErrors(err)
      if (Object.keys(serverErrors).length > 0) {
        setFormErrors((prev) => ({ ...prev, ...serverErrors }))
      }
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
                placeholder="Tìm theo tên hoặc acronym..."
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
                  <th>ACRONYM</th>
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
                        <div className="flex items-center gap-2">
                          <Link
                            to={`/conferences/${conf.id}`}
                            className="btn btn-secondary btn-sm"
                          >
                            <ExternalLink size={13} aria-hidden="true" />
                            <span>Chi tiết</span>
                          </Link>
                          {canManageItem(conf) && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm btn-danger-outline"
                              onClick={() => setDeleteTarget(conf)}
                              title="Xóa hội thảo"
                              aria-label={`Xóa hội thảo ${conf.acronym}`}
                            >
                              <Trash2 size={13} aria-hidden="true" />
                            </button>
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

      {showCreateModal && (
        <div className="ui-dialog-overlay" onClick={() => !submitting && setShowCreateModal(false)}>
          <div
            className="ui-dialog-panel"
            style={{ maxWidth: '620px', maxHeight: '90vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Tạo hội thảo khoa học mới"
          >
            <div className="ui-dialog-header">
              <h3 className="ui-dialog-title">Tạo hội thảo khoa học mới</h3>
              <button
                type="button"
                className="ui-dialog-close"
                onClick={() => setShowCreateModal(false)}
                aria-label="Đóng hộp thoại"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleCreate} noValidate className="space-y-4">
              <div className="settings-form-grid">
                <div>
                  <label className="auth-form-label" htmlFor="conf-title">Tên hội thảo *</label>
                  <input
                    id="conf-title"
                    type="text"
                    required
                    maxLength={BE_LIMITS.CONFERENCE_TITLE_MAX}
                    aria-invalid={Boolean(formErrors.title)}
                    aria-describedby={formErrors.title ? 'conf-title-error' : undefined}
                    className={`enterprise-input w-full p-2.5 mt-1 ${formErrors.title ? 'input-invalid' : ''}`.trim()}
                    value={title}
                    onChange={(e) => {
                      const val = e.target.value
                      setTitle(val)
                      if (formErrors.title) {
                        setFormErrors((prev) => ({
                          ...prev,
                          title: validateCreateField('title', val),
                        }))
                      }
                    }}
                    onBlur={() =>
                      setFormErrors((prev) => ({ ...prev, title: validateCreateField('title') }))
                    }
                    placeholder="VD: International Conference on AI 2026"
                  />
                  <FieldError id="conf-title-error" error={formErrors.title} />
                </div>
                <div>
                  <label className="auth-form-label" htmlFor="conf-acronym">Acronym *</label>
                  <input
                    id="conf-acronym"
                    type="text"
                    required
                    maxLength={BE_LIMITS.CONFERENCE_ACRONYM_MAX}
                    aria-invalid={Boolean(formErrors.acronym)}
                    aria-describedby={formErrors.acronym ? 'conf-acronym-error' : undefined}
                    className={`enterprise-input w-full p-2.5 mt-1 font-mono-code ${formErrors.acronym ? 'input-invalid' : ''}`.trim()}
                    value={acronym}
                    onChange={(e) => {
                      const val = e.target.value
                      setAcronym(val)
                      if (formErrors.acronym) {
                        setFormErrors((prev) => ({
                          ...prev,
                          acronym: validateCreateField('acronym', val),
                        }))
                      }
                    }}
                    onBlur={() =>
                      setFormErrors((prev) => ({
                        ...prev,
                        acronym: validateCreateField('acronym'),
                      }))
                    }
                    placeholder="VD: ICAI2026"
                  />
                  <FieldError id="conf-acronym-error" error={formErrors.acronym} />
                </div>
                <div>
                  <label className="auth-form-label" htmlFor="conf-start-date">Ngày bắt đầu *</label>
                  <input
                    id="conf-start-date"
                    type="datetime-local"
                    required
                    aria-invalid={Boolean(formErrors.startDate)}
                    aria-describedby={formErrors.startDate ? 'conf-start-error' : undefined}
                    className={`enterprise-input w-full p-2.5 mt-1 ${formErrors.startDate ? 'input-invalid' : ''}`.trim()}
                    value={startDate}
                    onChange={(e) => {
                      const val = e.target.value
                      setStartDate(val)
                      setFormErrors((prev) => ({
                        ...prev,
                        startDate: prev.startDate
                          ? validateCreateField('startDate', val)
                          : prev.startDate,
                        endDate:
                          prev.endDate || endDate
                            ? validateDateOrder(val, endDate, {
                                startLabel: 'Ngày bắt đầu',
                                endLabel: 'Ngày kết thúc',
                              })
                            : prev.endDate,
                      }))
                    }}
                    onBlur={() =>
                      setFormErrors((prev) => ({
                        ...prev,
                        startDate: validateCreateField('startDate'),
                      }))
                    }
                  />
                  <FieldError id="conf-start-error" error={formErrors.startDate} />
                </div>
                <div>
                  <label className="auth-form-label" htmlFor="conf-end-date">Ngày kết thúc *</label>
                  <input
                    id="conf-end-date"
                    type="datetime-local"
                    required
                    aria-invalid={Boolean(formErrors.endDate)}
                    aria-describedby={formErrors.endDate ? 'conf-end-error' : undefined}
                    className={`enterprise-input w-full p-2.5 mt-1 ${formErrors.endDate ? 'input-invalid' : ''}`.trim()}
                    value={endDate}
                    onChange={(e) => {
                      const val = e.target.value
                      setEndDate(val)
                      if (formErrors.endDate || (startDate && val)) {
                        setFormErrors((prev) => ({
                          ...prev,
                          endDate: validateCreateField('endDate', val),
                        }))
                      }
                    }}
                    onBlur={() =>
                      setFormErrors((prev) => ({
                        ...prev,
                        endDate: validateCreateField('endDate'),
                      }))
                    }
                  />
                  <FieldError id="conf-end-error" error={formErrors.endDate} />
                </div>
                <div>
                  <label className="auth-form-label" htmlFor="conf-theme">Chủ đề chính (Theme)</label>
                  <input
                    id="conf-theme"
                    type="text"
                    maxLength={BE_LIMITS.CONFERENCE_THEME_MAX}
                    aria-invalid={Boolean(formErrors.theme)}
                    aria-describedby={formErrors.theme ? 'conf-theme-error' : undefined}
                    className={`enterprise-input w-full p-2.5 mt-1 ${formErrors.theme ? 'input-invalid' : ''}`.trim()}
                    value={theme}
                    onChange={(e) => {
                      const val = e.target.value
                      setTheme(val)
                      if (formErrors.theme) {
                        setFormErrors((prev) => ({
                          ...prev,
                          theme: validateCreateField('theme', val),
                        }))
                      }
                    }}
                    onBlur={() =>
                      setFormErrors((prev) => ({ ...prev, theme: validateCreateField('theme') }))
                    }
                  />
                  <FieldError id="conf-theme-error" error={formErrors.theme} />
                </div>
                <div>
                  <label className="auth-form-label" htmlFor="conf-location">Địa điểm</label>
                  <input
                    id="conf-location"
                    type="text"
                    maxLength={BE_LIMITS.CONFERENCE_LOCATION_MAX}
                    aria-invalid={Boolean(formErrors.location)}
                    aria-describedby={formErrors.location ? 'conf-location-error' : undefined}
                    className={`enterprise-input w-full p-2.5 mt-1 ${formErrors.location ? 'input-invalid' : ''}`.trim()}
                    value={location}
                    onChange={(e) => {
                      const val = e.target.value
                      setLocation(val)
                      if (formErrors.location) {
                        setFormErrors((prev) => ({
                          ...prev,
                          location: validateCreateField('location', val),
                        }))
                      }
                    }}
                    onBlur={() =>
                      setFormErrors((prev) => ({
                        ...prev,
                        location: validateCreateField('location'),
                      }))
                    }
                    placeholder="Hanoi, Vietnam"
                  />
                  <FieldError id="conf-location-error" error={formErrors.location} />
                </div>
              </div>

              <div>
                <label className="auth-form-label" htmlFor="conf-description">Mô tả hội thảo *</label>
                <textarea
                  id="conf-description"
                  required
                  rows={3}
                  maxLength={BE_LIMITS.CONFERENCE_DESCRIPTION_MAX}
                  aria-invalid={Boolean(formErrors.description)}
                  aria-describedby={formErrors.description ? 'conf-description-error' : undefined}
                  className={`enterprise-input w-full p-2.5 mt-1 ${formErrors.description ? 'input-invalid' : ''}`.trim()}
                  value={description}
                  onChange={(e) => {
                    const val = e.target.value
                    setDescription(val)
                    if (formErrors.description) {
                      setFormErrors((prev) => ({
                        ...prev,
                        description: validateCreateField('description', val),
                      }))
                    }
                  }}
                  onBlur={() =>
                    setFormErrors((prev) => ({
                      ...prev,
                      description: validateCreateField('description'),
                    }))
                  }
                />
                <FieldError id="conf-description-error" error={formErrors.description} />
              </div>

              <div>
                <label className="auth-form-label" htmlFor="conf-criteria">Tiêu chí phản biện</label>
                <textarea
                  id="conf-criteria"
                  rows={3}
                  maxLength={BE_LIMITS.CONFERENCE_CRITERIA_MAX}
                  aria-invalid={Boolean(formErrors.reviewCriteria)}
                  aria-describedby={formErrors.reviewCriteria ? 'conf-criteria-error' : undefined}
                  className={`enterprise-input w-full p-2.5 mt-1 ${formErrors.reviewCriteria ? 'input-invalid' : ''}`.trim()}
                  value={reviewCriteria}
                  onChange={(e) => {
                    const val = e.target.value
                    setReviewCriteria(val)
                    if (formErrors.reviewCriteria) {
                      setFormErrors((prev) => ({
                        ...prev,
                        reviewCriteria: validateCreateField('reviewCriteria', val),
                      }))
                    }
                  }}
                  onBlur={() =>
                    setFormErrors((prev) => ({
                      ...prev,
                      reviewCriteria: validateCreateField('reviewCriteria'),
                    }))
                  }
                  placeholder="Nhập các tiêu chí chấm điểm phản biện..."
                />
                <FieldError id="conf-criteria-error" error={formErrors.reviewCriteria} />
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
