import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, Plus, Search, UploadCloud, X } from 'lucide-react'
import { TopHeader } from '../layouts/TopHeader'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../components/ui/ToastProvider'
import { ErrorStateBlock } from '../components/ui/ErrorStateBlock'
import { TableSkeleton } from '../components/ui/LoadingSkeleton'
import { FieldError } from '../components/ui/FieldError'
import { EmptyContentCard } from '../components/EmptyContentCard'
import { PaperAuthorsEditor } from '../components/PaperAuthorsEditor'
import {
  hasAuthorRowErrors,
  validateAuthorRows,
  type PaperAuthorDraft,
  type PaperAuthorRowError,
} from '../utils/paperAuthorsHelper'
import { conferencesApi, type ConferenceDto } from '../api/conferencesApi'
import { documentsApi } from '../api/documentsApi'
import {
  papersApi,
  type BackendPaperDto,
  type PaperStatusCode,
} from '../api/papersApi'
import { PaperStatusBadge } from '../components/ui/PaperStatusBadge'
import { getApiErrorMessage } from '../types/apiResponse'
import {
  BE_LIMITS,
  focusFirstErrorField,
  hasAnyError,
  mapServerValidationErrors,
  validateCommaSeparatedKeywords,
  validateFile,
  validateLength,
  validateRequired,
} from '../utils/validation'

type SubmissionFormErrors = {
  conferenceId?: string | null
  title?: string | null
  abstract?: string | null
  keywords?: string | null
  file?: string | null
}

export const SubmissionsPage: React.FC = () => {
  const { user } = useAuth()
  const toast = useToast()
  const userRoles = user?.roles ?? []
  const isManager =
    userRoles.includes('Administrator') || userRoles.includes('Organizer')

  const [papers, setPapers] = useState<BackendPaperDto[]>([])
  const [conferences, setConferences] = useState<ConferenceDto[]>([])
  const [loading, setLoading] = useState(true)
  const [papersError, setPapersError] = useState<string | null>(null)
  const requestSeqRef = useRef(0)

  const [search, setSearch] = useState('')
  const [conferenceFilter, setConferenceFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [roleViewFilter, setRoleViewFilter] = useState<'all' | 'submitted' | 'assigned'>('all')

  const [showAddModal, setShowAddModal] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [selectedConferenceId, setSelectedConferenceId] = useState('')
  const [newTitle, setNewTitle] = useState('')
  const [newAbstract, setNewAbstract] = useState('')
  const [newKeywords, setNewKeywords] = useState('')
  const [newTopicId, setNewTopicId] = useState('')
  const [selectedPdf, setSelectedPdf] = useState<File | null>(null)
  const [authors, setAuthors] = useState<PaperAuthorDraft[]>([])
  const [authorErrors, setAuthorErrors] = useState<PaperAuthorRowError[]>([])
  const [formErrors, setFormErrors] = useState<SubmissionFormErrors>({})

  const openSubmitModal = () => {
    setAuthors([
      {
        fullName: user?.fullName ?? '',
        email: user?.email ?? '',
        organization: user?.organization ?? '',
        country: user?.country ?? 'Vietnam',
        isCorresponding: true,
      },
    ])
    setAuthorErrors([{}])
    setFormErrors({})
    setShowAddModal(true)
  }

  const openConferences = conferences.filter((c) => c.status === 2)
  const activeConfTopics =
    conferences
      .find((c) => c.id === selectedConferenceId)
      ?.topics.filter((t) => t.status === 1) ?? []

  const fetchData = useCallback(async () => {
    const seq = ++requestSeqRef.current
    const [paperRes, confRes] = await Promise.allSettled([
      papersApi.getAll({
        conferenceId: conferenceFilter || undefined,
        status: statusFilter ? (Number(statusFilter) as PaperStatusCode) : undefined,
        search: search.trim() || undefined,
      }),
      conferencesApi.getAll(),
    ])

    if (seq !== requestSeqRef.current) return

    let toastMsg: string | null = null

    if (confRes.status === 'fulfilled') {
      setConferences(confRes.value)
      const firstOpen = confRes.value.find((c) => c.status === 2)
      if (firstOpen) {
        setSelectedConferenceId((prev) => prev || firstOpen.id)
      }
    } else {
      toastMsg = getApiErrorMessage(confRes.reason)
    }

    if (paperRes.status === 'fulfilled') {
      setPapers(paperRes.value)
      setPapersError(null)
    } else {
      const msg = getApiErrorMessage(paperRes.reason)
      setPapersError(msg)
      toastMsg = msg
    }

    setLoading(false)

    if (toastMsg) {
      toast.error(toastMsg)
    }
  }, [conferenceFilter, search, statusFilter, toast])

  const handleRetry = () => {
    setLoading(true)
    setPapersError(null)
    void fetchData()
  }

  useEffect(() => {
    let active = true
    void Promise.resolve().then(() => {
      if (active) void fetchData()
    })
    return () => {
      active = false
    }
  }, [fetchData])

  const validateFormField = (
    field: keyof SubmissionFormErrors,
    overrideVal?: string | File | null,
  ): string | null => {
    switch (field) {
      case 'conferenceId':
        return (typeof overrideVal === 'string' ? overrideVal : selectedConferenceId)
          ? null
          : 'Vui lòng chọn hội thảo đang mở nhận bài.'
      case 'title': {
        const val = typeof overrideVal === 'string' ? overrideVal : newTitle
        return (
          validateRequired(val, 'tiêu đề bài báo') ??
          validateLength(val, 'Tiêu đề bài báo', { max: BE_LIMITS.PAPER_TITLE_MAX })
        )
      }
      case 'abstract': {
        const val = typeof overrideVal === 'string' ? overrideVal : newAbstract
        return (
          validateRequired(val, 'tóm tắt (Abstract)') ??
          validateLength(val, 'Tóm tắt (Abstract)', { max: BE_LIMITS.PAPER_ABSTRACT_MAX })
        )
      }
      case 'keywords':
        return validateCommaSeparatedKeywords(
          typeof overrideVal === 'string' ? overrideVal : newKeywords,
          BE_LIMITS.PAPER_KEYWORDS_MAX,
        )
      case 'file': {
        const f = overrideVal instanceof File || overrideVal === null ? overrideVal : selectedPdf
        return validateFile(f, {
          required: false,
          label: 'Tệp bản thảo PDF',
          allowedExtensions: ['.pdf'],
          allowedMimeTypes: ['application/pdf'],
          maxBytes: BE_LIMITS.MAX_PDF_BYTES,
        })
      }
    }
  }

  const handleSubmitPaper = async (e: React.FormEvent) => {
    e.preventDefault()

    const nextErrors: SubmissionFormErrors = {
      conferenceId: validateFormField('conferenceId'),
      title: validateFormField('title'),
      abstract: validateFormField('abstract'),
      keywords: validateFormField('keywords'),
      file: validateFormField('file'),
    }
    const nextAuthorErrors = validateAuthorRows(authors)
    setFormErrors(nextErrors)
    setAuthorErrors(nextAuthorErrors)
    if (hasAnyError(nextErrors) || hasAuthorRowErrors(nextAuthorErrors)) {
      focusFirstErrorField(nextErrors, [
        { field: 'conferenceId', id: 'sub-conf-select' },
        { field: 'title', id: 'sub-paper-title' },
        { field: 'abstract', id: 'sub-paper-abstract' },
        { field: 'keywords', id: 'sub-paper-keywords' },
        { field: 'file', id: 'sub-paper-pdf' },
      ])
      return
    }

    setSubmitting(true)
    try {
      let documentId: string | undefined
      let fileName: string | undefined
      let fileSize: number | undefined

      if (selectedPdf) {
        const stored = await documentsApi.uploadPdf(selectedPdf)
        documentId = stored.id
        fileName = stored.originalFileName
        fileSize = stored.length
      }

      const normalizedAuthors = authors
        .filter((a) => a.fullName.trim() && a.email.trim())
        .map((a) => ({
          fullName: a.fullName.trim(),
          email: a.email.trim(),
          organization: a.organization.trim() || 'Chưa cập nhật',
          country: a.country.trim() || 'Vietnam',
          isCorresponding: a.isCorresponding,
        }))

      const created = await papersApi.submit({
        conferenceId: selectedConferenceId,
        title: newTitle.trim(),
        abstract: newAbstract.trim(),
        keywords: newKeywords.trim() || undefined,
        primaryTopicId: newTopicId || undefined,
        documentId,
        fileName,
        fileSize,
        authors: normalizedAuthors.length > 0 ? normalizedAuthors : undefined,
      })

      toast.success(`Đã nộp bài báo ${created.code} thành công.`)
      setShowAddModal(false)
      setNewTitle('')
      setNewAbstract('')
      setNewKeywords('')
      setNewTopicId('')
      setSelectedPdf(null)
      setAuthors([])
      setAuthorErrors([])
      setFormErrors({})
      await fetchData()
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

  return (
    <>
      <TopHeader showSearch={false} breadcrumb={['Không gian làm việc', 'Bài nộp khoa học']} />

      <div className="page-container">
        <div className="view-header-bar">
          <div>
            <h1 className="view-title-main">Danh sách Bài nộp Khoa học</h1>
            <p className="view-sub-text">
              Quản lý bản thảo, theo dõi phản biện kín và trạng thái xét duyệt từ cơ sở dữ liệu
            </p>
          </div>
          <button
            type="button"
            onClick={openSubmitModal}
            className="btn btn-primary"
            disabled={openConferences.length === 0}
            title={
              openConferences.length === 0
                ? 'Chưa có hội thảo nào ở trạng thái Đang mở nhận bài'
                : 'Nộp bài báo mới'
            }
          >
            <Plus size={16} aria-hidden="true" />
            <span>Nộp bài báo mới</span>
          </button>
        </div>

        {!loading && openConferences.length === 0 && (
          <div className="ui-warning-banner items-center justify-between flex-wrap" role="status">
            <div className="flex items-start gap-2.5">
              <AlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '1px' }} />
              <span>
                Hiện chưa có hội thảo nào ở trạng thái <strong>Đang mở nhận bài</strong> nên nút nộp bài tạm khóa.
              </span>
            </div>
            <Link to="/conferences" className="btn btn-secondary btn-sm">
              Xem lịch hội thảo
            </Link>
          </div>
        )}

        {(() => {
          const mySubmittedCount = papers.filter((p) => p.submittedByUserId === user?.id).length
          const assignedToMeCount = papers.filter((p) => p.submittedByUserId !== user?.id).length
          const showDualRoleTabs =
            !isManager &&
            ((userRoles.includes('Author') && userRoles.includes('Reviewer')) ||
              (mySubmittedCount > 0 && assignedToMeCount > 0))
          const displayedPapers =
            !showDualRoleTabs || roleViewFilter === 'all'
              ? papers
              : roleViewFilter === 'submitted'
                ? papers.filter((p) => p.submittedByUserId === user?.id)
                : papers.filter((p) => p.submittedByUserId !== user?.id)

          return (
            <div className="card table-card">
              {showDualRoleTabs && (
                <div className="role-tabs-bar" role="tablist" aria-label="Phân loại vai trò bài báo">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={roleViewFilter === 'all'}
                    className={`btn btn-sm ${roleViewFilter === 'all' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setRoleViewFilter('all')}
                  >
                    Tất cả ({papers.length})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={roleViewFilter === 'submitted'}
                    className={`btn btn-sm ${roleViewFilter === 'submitted' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setRoleViewFilter('submitted')}
                  >
                    Bài tôi nộp ({mySubmittedCount})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={roleViewFilter === 'assigned'}
                    className={`btn btn-sm ${roleViewFilter === 'assigned' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setRoleViewFilter('assigned')}
                  >
                    Được phân công chấm ({assignedToMeCount})
                  </button>
                </div>
              )}

              <div className="filter-bar-single-row">
                <div className="filter-inputs-group">
                  <div className="filter-search-box">
                    <Search size={14} className="filter-search-icon" aria-hidden="true" />
                    <input
                      type="text"
                      placeholder="Tìm theo mã bài, tiêu đề, từ khóa..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="filter-search-input"
                      aria-label="Tìm kiếm bài nộp"
                    />
                  </div>

                  <select
                    value={conferenceFilter}
                    onChange={(e) => setConferenceFilter(e.target.value)}
                    className="filter-select-craft"
                    aria-label="Lọc theo hội thảo"
                  >
                    <option value="">Hội thảo: Tất cả</option>
                    {conferences.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.acronym}
                      </option>
                    ))}
                  </select>

                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="filter-select-craft"
                    aria-label="Lọc theo trạng thái bài báo"
                  >
                    <option value="">Trạng thái: Tất cả</option>
                    <option value="1">Mới nộp</option>
                    <option value="2">Đang phản biện</option>
                    <option value="3">Cần chỉnh sửa</option>
                    <option value="4">Chấp nhận</option>
                    <option value="5">Từ chối</option>
                    <option value="6">Đã rút</option>
                  </select>
                </div>
                <span className="filter-results-count tabular-nums">
                  {papersError ? 'Lỗi tải dữ liệu' : `${displayedPapers.length} bài báo`}
                </span>
              </div>

              {papersError ? (
                <ErrorStateBlock message={papersError} onRetry={handleRetry} />
              ) : loading ? (
                <TableSkeleton rows={5} columns={7} />
              ) : displayedPapers.length === 0 ? (
                <div className="table-empty-wrap">
                  <EmptyContentCard
                    title="Chưa có bài báo nào phù hợp"
                    subtitle="Thử thay đổi điều kiện tìm kiếm hoặc bấm 'Nộp bài báo mới' khi có hội thảo đang mở nhận bài."
                  />
                </div>
              ) : (
                <div className="table-container">
                  <table className="custom-table">
                    <thead>
                      <tr>
                        <th>MÃ BÀI</th>
                        <th>TIÊU ĐỀ BÀI BÁO</th>
                        <th>HỘI THẢO</th>
                        <th>TÁC GIẢ / VAI TRÒ</th>
                        <th>CHỦ ĐỀ</th>
                        <th>TRẠNG THÁI</th>
                        <th className="table-col-numeric">PHẢN BIỆN</th>
                        <th className="table-col-numeric">NGÀY NỘP</th>
                      </tr>
                    </thead>
                    <tbody>
                      {displayedPapers.map((paper) => {
                        const isMineSubmitted = paper.submittedByUserId === user?.id
                        return (
                          <tr key={paper.id}>
                            <td>
                              <Link to={`/submissions/${paper.id}`} className="table-code-link">
                                {paper.code}
                              </Link>
                            </td>
                            <td style={{ maxWidth: '300px' }}>
                              <Link to={`/submissions/${paper.id}`} className="table-title-link">
                                {paper.title}
                              </Link>
                            </td>
                            <td className="font-mono-code text-xs">{paper.conferenceAcronym}</td>
                            <td className="text-xs text-slate-600">
                              <div className="space-y-1">
                                {!isManager && (
                                  <div>
                                    <span
                                      className={`badge ${isMineSubmitted ? 'badge-blue' : 'badge-purple'}`}
                                    >
                                      {isMineSubmitted ? 'Bài tôi nộp' : 'Phân công chấm'}
                                    </span>
                                  </div>
                                )}
                                <div>
                                  {paper.authors.length > 0
                                    ? paper.authors.map((a) => a.fullName).join(', ')
                                    : 'Ẩn danh (Double-blind)'}
                                </div>
                              </div>
                            </td>
                            <td>
                              <span className="badge badge-blue">
                                {paper.primaryTopicName || 'Chưa phân chủ đề'}
                              </span>
                            </td>
                            <td>
                              <PaperStatusBadge status={paper.status} />
                            </td>
                            <td className="table-col-numeric text-xs text-slate-600">
                              {paper.reviews.length} phân công
                            </td>
                            <td className="table-col-numeric activity-row-meta">
                              {new Date(paper.createdAt).toLocaleDateString('vi-VN')}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )
        })()}

        {showAddModal && (
          <div className="ui-dialog-overlay" onClick={() => !submitting && setShowAddModal(false)}>
            <div
              className="ui-dialog-panel"
              style={{ maxWidth: '580px', maxHeight: '90vh', overflowY: 'auto' }}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label="Nộp bài báo khoa học mới"
            >
              <div className="ui-dialog-header">
                <h3 className="ui-dialog-title">Nộp bài báo khoa học mới</h3>
                <button
                  type="button"
                  className="ui-dialog-close"
                  onClick={() => setShowAddModal(false)}
                  aria-label="Đóng hộp thoại"
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>

              <form onSubmit={handleSubmitPaper} noValidate className="space-y-4">
                <div>
                  <label className="auth-form-label" htmlFor="sub-conf-select">
                    Hội thảo đang mở nhận bài *
                  </label>
                  <select
                    id="sub-conf-select"
                    required
                    aria-invalid={Boolean(formErrors.conferenceId)}
                    aria-describedby={formErrors.conferenceId ? 'sub-conf-error' : undefined}
                    className={`enterprise-select w-full p-2.5 mt-1 ${formErrors.conferenceId ? 'input-invalid' : ''}`.trim()}
                    value={selectedConferenceId}
                    onChange={(e) => {
                      const val = e.target.value
                      setSelectedConferenceId(val)
                      setNewTopicId('')
                      if (formErrors.conferenceId) {
                        setFormErrors((prev) => ({
                          ...prev,
                          conferenceId: validateFormField('conferenceId', val),
                        }))
                      }
                    }}
                  >
                    {openConferences.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.acronym} – {c.title}
                      </option>
                    ))}
                  </select>
                  <FieldError id="sub-conf-error" error={formErrors.conferenceId} />
                </div>

                <div>
                  <label className="auth-form-label" htmlFor="sub-topic-select">
                    Chủ đề chính
                  </label>
                  <select
                    id="sub-topic-select"
                    className="enterprise-select w-full p-2.5 mt-1"
                    value={newTopicId}
                    onChange={(e) => setNewTopicId(e.target.value)}
                  >
                    <option value="">-- Chọn chủ đề --</option>
                    {activeConfTopics.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="auth-form-label" htmlFor="sub-paper-title">
                    Tiêu đề bài báo *
                  </label>
                  <input
                    id="sub-paper-title"
                    type="text"
                    required
                    maxLength={BE_LIMITS.PAPER_TITLE_MAX}
                    aria-invalid={Boolean(formErrors.title)}
                    aria-describedby={formErrors.title ? 'sub-title-error' : undefined}
                    placeholder="Nhập tên bài báo..."
                    value={newTitle}
                    onChange={(e) => {
                      const val = e.target.value
                      setNewTitle(val)
                      if (formErrors.title) {
                        setFormErrors((prev) => ({
                          ...prev,
                          title: validateFormField('title', val),
                        }))
                      }
                    }}
                    onBlur={() =>
                      setFormErrors((prev) => ({ ...prev, title: validateFormField('title') }))
                    }
                    className={`enterprise-input w-full p-2.5 mt-1 ${formErrors.title ? 'input-invalid' : ''}`.trim()}
                  />
                  <FieldError id="sub-title-error" error={formErrors.title} />
                </div>

                <div>
                  <label className="auth-form-label" htmlFor="sub-paper-abstract">
                    Tóm tắt (Abstract) *
                  </label>
                  <textarea
                    id="sub-paper-abstract"
                    required
                    rows={4}
                    maxLength={BE_LIMITS.PAPER_ABSTRACT_MAX}
                    aria-invalid={Boolean(formErrors.abstract)}
                    aria-describedby={formErrors.abstract ? 'sub-abstract-error' : undefined}
                    placeholder="Nhập tóm tắt nội dung nghiên cứu..."
                    value={newAbstract}
                    onChange={(e) => {
                      const val = e.target.value
                      setNewAbstract(val)
                      if (formErrors.abstract) {
                        setFormErrors((prev) => ({
                          ...prev,
                          abstract: validateFormField('abstract', val),
                        }))
                      }
                    }}
                    onBlur={() =>
                      setFormErrors((prev) => ({
                        ...prev,
                        abstract: validateFormField('abstract'),
                      }))
                    }
                    className={`enterprise-input w-full p-2.5 mt-1 ${formErrors.abstract ? 'input-invalid' : ''}`.trim()}
                  />
                  <FieldError id="sub-abstract-error" error={formErrors.abstract} />
                </div>

                <div>
                  <label className="auth-form-label" htmlFor="sub-paper-keywords">
                    Từ khóa (Keywords – cách nhau bằng dấu phẩy)
                  </label>
                  <input
                    id="sub-paper-keywords"
                    type="text"
                    maxLength={BE_LIMITS.PAPER_KEYWORDS_MAX}
                    aria-invalid={Boolean(formErrors.keywords)}
                    aria-describedby={formErrors.keywords ? 'sub-keywords-error' : undefined}
                    placeholder="AI, Machine Learning, NLP"
                    value={newKeywords}
                    onChange={(e) => {
                      const val = e.target.value
                      setNewKeywords(val)
                      if (formErrors.keywords) {
                        setFormErrors((prev) => ({
                          ...prev,
                          keywords: validateFormField('keywords', val),
                        }))
                      }
                    }}
                    onBlur={() =>
                      setFormErrors((prev) => ({
                        ...prev,
                        keywords: validateFormField('keywords'),
                      }))
                    }
                    className={`enterprise-input w-full p-2.5 mt-1 ${formErrors.keywords ? 'input-invalid' : ''}`.trim()}
                  />
                  <FieldError id="sub-keywords-error" error={formErrors.keywords} />
                </div>

                <PaperAuthorsEditor
                  idPrefix="sub"
                  authors={authors}
                  errors={authorErrors}
                  onChange={setAuthors}
                  onErrorsChange={setAuthorErrors}
                />

                <div>
                  <label className="auth-form-label" htmlFor="sub-paper-pdf">
                    Tệp bản thảo PDF (tùy chọn · tối đa 25MB)
                  </label>
                  <label
                    className={`btn btn-secondary w-full mt-1 ${formErrors.file ? 'input-invalid' : ''}`.trim()}
                    style={{ cursor: 'pointer' }}
                  >
                    <UploadCloud size={15} aria-hidden="true" />
                    <span>{selectedPdf ? selectedPdf.name : 'Chọn tệp PDF bản thảo'}</span>
                    <input
                      id="sub-paper-pdf"
                      type="file"
                      accept="application/pdf,.pdf"
                      hidden
                      onChange={(e) => {
                        const file = e.target.files?.[0] ?? null
                        setSelectedPdf(file)
                        setFormErrors((prev) => ({
                          ...prev,
                          file: validateFormField('file', file),
                        }))
                      }}
                    />
                  </label>
                  <FieldError id="sub-file-error" error={formErrors.file} />
                </div>

                <div className="ui-dialog-actions">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={submitting}
                    onClick={() => setShowAddModal(false)}
                  >
                    Hủy
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={submitting}>
                    {submitting ? 'Đang nộp bài...' : 'Xác nhận nộp bài'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </>
  )
}
