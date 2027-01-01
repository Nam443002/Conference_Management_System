import React, { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  MapPin,
  Plus,
  Save,
  Send,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react'
import {
  conferencesApi,
  type ConferenceDto,
  type CreateConferencePayload,
  type DeadlineTypeValue,
} from '../api/conferencesApi'
import { documentsApi } from '../api/documentsApi'
import { papersApi } from '../api/papersApi'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../components/ui/ToastProvider'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { ConferenceFormModal } from '../components/ConferenceFormModal'
import { PaperAuthorsEditor } from '../components/PaperAuthorsEditor'
import {
  hasAuthorRowErrors,
  validateAuthorRows,
  type PaperAuthorDraft,
  type PaperAuthorRowError,
} from '../utils/paperAuthorsHelper'
import { ErrorStateBlock } from '../components/ui/ErrorStateBlock'
import { DetailSkeleton } from '../components/ui/LoadingSkeleton'
import { FieldError } from '../components/ui/FieldError'
import { EmptyContentCard } from '../components/EmptyContentCard'
import { getConferenceStatusMeta } from '../utils/statusMeta'
import { getDeadlineDisplayStatus } from '../utils/deadlineHelper'
import { getApiErrorMessage } from '../types/apiResponse'
import {
  BE_LIMITS,
  focusFirstErrorField,
  hasAnyError,
  mapServerValidationErrors,
  validateCommaSeparatedKeywords,
  validateDeadlineChronology,
  validateFile,
  validateLength,
  validateRequired,
} from '../utils/validation'

const DEADLINE_TYPE_LABELS: Record<DeadlineTypeValue, string> = {
  1: 'Nộp tóm tắt (Abstract)',
  2: 'Nộp toàn văn (Full Paper)',
  3: 'Hạn phản biện',
  4: 'Bản in kỷ yếu (Camera-Ready)',
  5: 'Thông báo kết quả',
  6: 'Hạn đăng ký tham dự',
  7: 'Khác',
}

export const ConferenceDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const toast = useToast()

  const [conference, setConference] = useState<ConferenceDto | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'overview' | 'topics' | 'deadlines' | 'criteria'>(
    'overview',
  )

  const [topicName, setTopicName] = useState('')
  const [topicDesc, setTopicDesc] = useState('')
  const [savingTopic, setSavingTopic] = useState(false)

  const [deadlineName, setDeadlineName] = useState('')
  const [deadlineType, setDeadlineType] = useState<DeadlineTypeValue>(2)
  const [deadlineDueDate, setDeadlineDueDate] = useState('')
  const [deadlineDesc, setDeadlineDesc] = useState('')
  const [savingDeadline, setSavingDeadline] = useState(false)

  const [criteriaText, setCriteriaText] = useState('')
  const [savingCriteria, setSavingCriteria] = useState(false)

  const [showSubmitModal, setShowSubmitModal] = useState(false)
  const [showEditConferenceModal, setShowEditConferenceModal] = useState(false)
  const [paperTitle, setPaperTitle] = useState('')
  const [paperAbstract, setPaperAbstract] = useState('')
  const [paperKeywords, setPaperKeywords] = useState('')
  const [paperTopicId, setPaperTopicId] = useState('')
  const [paperFile, setPaperFile] = useState<File | null>(null)
  const [paperAuthors, setPaperAuthors] = useState<PaperAuthorDraft[]>([])
  const [paperAuthorErrors, setPaperAuthorErrors] = useState<PaperAuthorRowError[]>([])
  const [submittingPaper, setSubmittingPaper] = useState(false)

  const openPaperSubmitModal = () => {
    setPaperAuthors([
      {
        fullName: user?.fullName ?? '',
        email: user?.email ?? '',
        organization: user?.organization ?? '',
        country: user?.country ?? 'Vietnam',
        isCorresponding: true,
      },
    ])
    setPaperAuthorErrors([{}])
    setPaperErrors({})
    setShowSubmitModal(true)
  }

  const [topicErrors, setTopicErrors] = useState<{ name?: string | null; description?: string | null }>({})
  const [deadlineErrors, setDeadlineErrors] = useState<{
    name?: string | null
    dueDate?: string | null
    description?: string | null
  }>({})
  const [criteriaError, setCriteriaError] = useState<string | null>(null)
  const [paperErrors, setPaperErrors] = useState<{
    title?: string | null
    abstract?: string | null
    keywords?: string | null
    file?: string | null
  }>({})

  const [confirmState, setConfirmState] = useState<{
    title: string
    message: string
    confirmLabel?: string
    variant?: 'primary' | 'warning' | 'danger'
    action: () => Promise<void>
  } | null>(null)
  const [runningConfirm, setRunningConfirm] = useState(false)

  const loadConference = useCallback(async () => {
    if (!id) return
    try {
      const data = await conferencesApi.getById(id)
      setConference(data)
      setCriteriaText(data.reviewCriteria ?? '')
      setLoadError(null)
    } catch (err) {
      const msg = getApiErrorMessage(err)
      setLoadError(msg)
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }, [id, toast])

  const handleRetry = () => {
    setLoading(true)
    setLoadError(null)
    void loadConference()
  }

  useEffect(() => {
    let active = true
    void Promise.resolve().then(() => {
      if (active) void loadConference()
    })
    return () => {
      active = false
    }
  }, [loadConference])

  if (loading) {
    return <DetailSkeleton />
  }

  if (loadError || !conference) {
    return (
      <div className="page-container">
        <div className="card">
          {loadError ? (
            <ErrorStateBlock message={loadError} onRetry={handleRetry} />
          ) : (
            <EmptyContentCard
              title="Không tìm thấy hội thảo"
              subtitle="Hội thảo có thể đã bị xóa hoặc bạn không có quyền truy cập."
            />
          )}
        </div>
      </div>
    )
  }

  const userRoles = user?.roles ?? []
  const canManage =
    userRoles.includes('Administrator') ||
    (userRoles.includes('Organizer') && conference.createdBy === user?.id)

  const statusMeta = getConferenceStatusMeta(conference.status)

  const latestSubmissionDeadlineIso =
    conference.deadlines
      .filter((d) => d.type === 1 || d.type === 2)
      .map((d) => d.dueDate)
      .sort((a, b) => Date.parse(b) - Date.parse(a))[0] ?? null
  const submissionDeadlineStatus = getDeadlineDisplayStatus(latestSubmissionDeadlineIso)
  const isSubmissionLockedByDeadline = Boolean(submissionDeadlineStatus?.isPassed)

  const handleUpdateConference = async (payload: CreateConferencePayload) => {
    const updated = await conferencesApi.update(conference.id, payload)
    setConference(updated)
    setCriteriaText(updated.reviewCriteria ?? '')
    toast.success('Đã cập nhật thông tin hội thảo thành công.')
  }

  const handleTransition = async (
    action:
      | 'publish'
      | 'close-submission'
      | 'reopen-submission'
      | 'start-review'
      | 'complete'
      | 'archive',
  ) => {
    try {
      const updated = await conferencesApi.transition(conference.id, action)
      setConference(updated)
      toast.success('Đã chuyển trạng thái hội thảo thành công.')
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    }
  }

  const requestConfirmedTransition = (
    action: 'start-review' | 'complete' | 'archive',
    titleText: string,
    messageText: string,
    confirmLabel: string,
    variant: 'warning' | 'danger' = 'warning',
  ) => {
    setConfirmState({
      title: titleText,
      message: messageText,
      confirmLabel,
      variant,
      action: async () => {
        await handleTransition(action)
      },
    })
  }

  const validateTopicName = (val: string): string | null => {
    const basic =
      validateRequired(val, 'tên chủ đề') ??
      validateLength(val, 'Tên chủ đề', { max: BE_LIMITS.TOPIC_NAME_MAX })
    if (basic) return basic
    const normalized = val.trim().toLowerCase()
    if (conference.topics.some((t) => t.name.trim().toLowerCase() === normalized)) {
      return `Chủ đề "${val.trim()}" đã tồn tại trong hội thảo này.`
    }
    return null
  }

  const handleAddTopic = async (e: React.FormEvent) => {
    e.preventDefault()
    const nextErrors = {
      name: validateTopicName(topicName),
      description: validateLength(topicDesc, 'Mô tả chủ đề', {
        max: BE_LIMITS.TOPIC_DESCRIPTION_MAX,
      }),
    }
    setTopicErrors(nextErrors)
    if (hasAnyError(nextErrors)) {
      focusFirstErrorField(nextErrors, [
        { field: 'name', id: 'topic-name-input' },
        { field: 'description', id: 'topic-desc-input' },
      ])
      return
    }
    setSavingTopic(true)
    try {
      await conferencesApi.createTopic(conference.id, {
        name: topicName.trim(),
        description: topicDesc.trim() || undefined,
      })
      toast.success('Đã thêm chủ đề mới.')
      setTopicName('')
      setTopicDesc('')
      setTopicErrors({})
      await loadConference()
    } catch (err) {
      const serverErrors = mapServerValidationErrors(err)
      if (Object.keys(serverErrors).length > 0) {
        setTopicErrors((prev) => ({ ...prev, ...serverErrors }))
      }
      toast.error(getApiErrorMessage(err))
    } finally {
      setSavingTopic(false)
    }
  }

  const handleAddDeadline = async (e: React.FormEvent) => {
    e.preventDefault()
    const nextErrors = {
      name:
        validateRequired(deadlineName, 'tên mốc thời hạn') ??
        validateLength(deadlineName, 'Tên mốc thời hạn', { max: BE_LIMITS.DEADLINE_NAME_MAX }),
      dueDate: validateDeadlineChronology(deadlineType, deadlineDueDate, conference.deadlines),
      description: validateLength(deadlineDesc, 'Ghi chú mốc thời hạn', {
        max: BE_LIMITS.DEADLINE_DESCRIPTION_MAX,
      }),
    }
    setDeadlineErrors(nextErrors)
    if (hasAnyError(nextErrors)) {
      focusFirstErrorField(nextErrors, [
        { field: 'name', id: 'dl-name-input' },
        { field: 'dueDate', id: 'dl-due-input' },
        { field: 'description', id: 'dl-desc-input' },
      ])
      return
    }
    setSavingDeadline(true)
    try {
      await conferencesApi.createDeadline(conference.id, {
        type: deadlineType,
        name: deadlineName.trim(),
        dueDate: new Date(deadlineDueDate).toISOString(),
        description: deadlineDesc.trim() || undefined,
      })
      toast.success('Đã thêm mốc thời hạn mới.')
      setDeadlineName('')
      setDeadlineDueDate('')
      setDeadlineDesc('')
      setDeadlineErrors({})
      await loadConference()
    } catch (err) {
      const serverErrors = mapServerValidationErrors(err)
      if (Object.keys(serverErrors).length > 0) {
        setDeadlineErrors((prev) => ({ ...prev, ...serverErrors }))
      }
      toast.error(getApiErrorMessage(err))
    } finally {
      setSavingDeadline(false)
    }
  }

  const validateCriteriaText = (val: string): string | null =>
    validateRequired(val, 'tiêu chí phản biện') ??
    validateLength(val, 'Tiêu chí phản biện', { max: BE_LIMITS.CONFERENCE_CRITERIA_MAX })

  const handleSaveCriteria = async (e: React.FormEvent) => {
    e.preventDefault()
    const errMsg = validateCriteriaText(criteriaText)
    setCriteriaError(errMsg)
    if (errMsg) {
      focusFirstErrorField({ criteria: errMsg }, [{ field: 'criteria', id: 'conf-criteria-textarea' }])
      return
    }
    setSavingCriteria(true)
    try {
      const updated = await conferencesApi.updateReviewCriteria(conference.id, criteriaText.trim())
      setConference(updated)
      setCriteriaError(null)
      toast.success('Đã lưu tiêu chí phản biện.')
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setSavingCriteria(false)
    }
  }

  const validatePaperField = (
    field: 'title' | 'abstract' | 'keywords' | 'file',
    overrideVal?: string | File | null,
  ): string | null => {
    switch (field) {
      case 'title': {
        const val = typeof overrideVal === 'string' ? overrideVal : paperTitle
        return (
          validateRequired(val, 'tiêu đề bài báo') ??
          validateLength(val, 'Tiêu đề bài báo', { max: BE_LIMITS.PAPER_TITLE_MAX })
        )
      }
      case 'abstract': {
        const val = typeof overrideVal === 'string' ? overrideVal : paperAbstract
        return (
          validateRequired(val, 'tóm tắt (Abstract)') ??
          validateLength(val, 'Tóm tắt (Abstract)', { max: BE_LIMITS.PAPER_ABSTRACT_MAX })
        )
      }
      case 'keywords':
        return validateCommaSeparatedKeywords(
          typeof overrideVal === 'string' ? overrideVal : paperKeywords,
          BE_LIMITS.PAPER_KEYWORDS_MAX,
        )
      case 'file': {
        const f = overrideVal instanceof File || overrideVal === null ? overrideVal : paperFile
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
    const nextErrors = {
      title: validatePaperField('title'),
      abstract: validatePaperField('abstract'),
      keywords: validatePaperField('keywords'),
      file: validatePaperField('file'),
    }
    const nextAuthorErrors = validateAuthorRows(paperAuthors)
    setPaperErrors(nextErrors)
    setPaperAuthorErrors(nextAuthorErrors)
    if (hasAnyError(nextErrors) || hasAuthorRowErrors(nextAuthorErrors)) {
      focusFirstErrorField(nextErrors, [
        { field: 'title', id: 'cd-paper-title' },
        { field: 'abstract', id: 'cd-paper-abstract' },
        { field: 'keywords', id: 'cd-paper-keywords' },
        { field: 'file', id: 'cd-paper-file' },
      ])
      return
    }
    setSubmittingPaper(true)
    try {
      let documentId: string | null = null
      let fileName: string | null = null
      let fileSize: number | null = null

      if (paperFile) {
        const stored = await documentsApi.uploadPdf(paperFile)
        documentId = stored.id
        fileName = stored.originalFileName
        fileSize = stored.length
      }

      const normalizedAuthors = paperAuthors
        .filter((a) => a.fullName.trim() && a.email.trim())
        .map((a) => ({
          fullName: a.fullName.trim(),
          email: a.email.trim(),
          organization: a.organization.trim() || 'Chưa cập nhật',
          country: a.country.trim() || 'Vietnam',
          isCorresponding: a.isCorresponding,
        }))

      const created = await papersApi.submit({
        conferenceId: conference.id,
        title: paperTitle.trim(),
        abstract: paperAbstract.trim(),
        keywords: paperKeywords.trim() || null,
        primaryTopicId: paperTopicId.trim() || null,
        documentId,
        fileName,
        fileSize,
        authors: normalizedAuthors.length > 0 ? normalizedAuthors : null,
      })
      toast.success(`Đã nộp bài báo ${created.code} thành công.`)
      setShowSubmitModal(false)
      navigate(`/submissions/${created.id}`)
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setSubmittingPaper(false)
    }
  }

  return (
    <div className="page-container">
      <div className="view-header-bar">
        <div>
          <Link to="/conferences" className="btn btn-secondary btn-sm" style={{ marginBottom: '10px' }}>
            ← Quay lại Danh sách Hội thảo
          </Link>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="view-title-main">{conference.title}</h1>
            <span className="badge badge-blue font-mono-code">{conference.acronym}</span>
            <span className={`badge ${statusMeta.badgeClass}`}>{statusMeta.label}</span>
          </div>
          <p className="view-sub-text">{conference.description}</p>
          {submissionDeadlineStatus && (
            <div className="mt-2 flex items-center gap-2 flex-wrap">
              <span
                className={`badge ${submissionDeadlineStatus.isPassed ? 'badge-red' : 'badge-blue'} tabular-nums`}
              >
                <Clock size={12} aria-hidden="true" style={{ marginRight: '4px' }} />
                Hạn nộp bài: {submissionDeadlineStatus.summaryText}
              </span>
            </div>
          )}
        </div>

        <div className="view-header-actions">
          {canManage && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setShowEditConferenceModal(true)}
            >
              <Edit3 size={15} aria-hidden="true" />
              <span>Chỉnh sửa hội thảo</span>
            </button>
          )}
          {conference.status === 2 && (
            <button
              type="button"
              className="btn btn-primary"
              disabled={isSubmissionLockedByDeadline}
              title={
                isSubmissionLockedByDeadline
                  ? `Đã quá hạn nộp bài (${submissionDeadlineStatus?.formattedDate ?? ''})`
                  : 'Nộp bài báo vào hội thảo'
              }
              onClick={openPaperSubmitModal}
            >
              <Send size={15} aria-hidden="true" />
              <span>{isSubmissionLockedByDeadline ? 'Đã quá hạn nộp bài' : 'Nộp bài báo'}</span>
            </button>
          )}
          {canManage && conference.status === 1 && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => handleTransition('publish')}
            >
              <CheckCircle2 size={15} aria-hidden="true" />
              <span>Xuất bản nhận bài</span>
            </button>
          )}
          {canManage && conference.status === 2 && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => handleTransition('close-submission')}
            >
              Đóng nhận bài
            </button>
          )}
          {canManage && conference.status === 3 && (
            <>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => handleTransition('reopen-submission')}
              >
                Mở lại nhận bài
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() =>
                  requestConfirmedTransition(
                    'start-review',
                    'Xác nhận bắt đầu phản biện',
                    `Chuyển hội thảo ${conference.acronym} sang giai đoạn Đang phản biện? Khi bắt đầu phản biện, cổng nộp bài mới sẽ đóng để Ban tổ chức phân công và chấm bài.`,
                    'Bắt đầu phản biện',
                    'warning',
                  )
                }
              >
                Bắt đầu phản biện
              </button>
            </>
          )}
          {canManage && conference.status === 4 && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() =>
                requestConfirmedTransition(
                  'complete',
                  'Xác nhận hoàn tất hội thảo',
                  `Đánh dấu hội thảo ${conference.acronym} đã Hoàn tất? Sau khi hoàn tất, hệ thống sẽ khóa toàn bộ việc chỉnh sửa bài báo, nộp phiên bản mới, phân công và chấm điểm phản biện.`,
                  'Hoàn tất hội thảo',
                  'warning',
                )
              }
            >
              Hoàn tất hội thảo
            </button>
          )}
          {canManage && conference.status === 5 && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() =>
                requestConfirmedTransition(
                  'archive',
                  'Xác nhận lưu trữ hội thảo',
                  `Chuyển hội thảo ${conference.acronym} sang trạng thái Lưu trữ (chỉ đọc)? Hành động này đóng toàn bộ quy trình tác nghiệp của hội thảo.`,
                  'Xác nhận lưu trữ',
                  'danger',
                )
              }
            >
              Lưu trữ
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 flex-wrap" role="tablist" aria-label="Thông tin chi tiết hội thảo">
        {(
          [
            ['overview', 'Thông tin chung'],
            ['topics', `Chủ đề (${conference.topics.length})`],
            ['deadlines', `Mốc thời hạn (${conference.deadlines.length})`],
            ['criteria', 'Tiêu chí phản biện'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={activeTab === key}
            className={`btn btn-sm ${activeTab === key ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActiveTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <div className="card space-y-4">
          {conference.status === 2 && isSubmissionLockedByDeadline && (
            <div className="ui-warning-banner" role="status">
              <AlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '1px' }} />
              <span>
                Cổng nộp bài của hội thảo đã qua mốc thời hạn ({submissionDeadlineStatus?.formattedDate}). Tác giả không thể nộp thêm bài mới trừ khi Ban tổ chức gia hạn mốc thời hạn.
              </span>
            </div>
          )}
          <div className="settings-form-grid">
            <div>
              <span className="activity-row-meta">Thời gian diễn ra</span>
              <div className="activity-row-title text-sm mt-1 flex items-center gap-1.5 tabular-nums">
                <Calendar size={14} className="icon-primary" aria-hidden="true" />
                <span>
                  {new Date(conference.startDate).toLocaleString('vi-VN')} –{' '}
                  {new Date(conference.endDate).toLocaleString('vi-VN')}
                </span>
              </div>
            </div>
            <div>
              <span className="activity-row-meta">Địa điểm</span>
              <div className="activity-row-title text-sm mt-1 flex items-center gap-1.5">
                <MapPin size={14} className="icon-primary" aria-hidden="true" />
                <span>{conference.location || 'Chưa cập nhật'}</span>
              </div>
            </div>
            <div>
              <span className="activity-row-meta">Chủ đề (Theme)</span>
              <div className="text-sm text-slate-800 mt-1">
                {conference.theme || 'Chưa cập nhật'}
              </div>
            </div>
            <div>
              <span className="activity-row-meta">Ngày khởi tạo</span>
              <div className="text-sm text-slate-800 mt-1 tabular-nums">
                {new Date(conference.createdAt).toLocaleString('vi-VN')}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'topics' && (
        <div className="card space-y-4">
          <div className="card-header">
            <h2 className="card-title">Danh sách Chủ đề chuyên môn</h2>
          </div>

          {canManage && (
            <form onSubmit={handleAddTopic} noValidate className="flex flex-wrap gap-3 items-start">
              <div style={{ flex: '1 1 220px' }}>
                <label className="auth-form-label" htmlFor="topic-name-input">Tên chủ đề *</label>
                <input
                  id="topic-name-input"
                  type="text"
                  required
                  maxLength={BE_LIMITS.TOPIC_NAME_MAX}
                  aria-invalid={Boolean(topicErrors.name)}
                  aria-describedby={topicErrors.name ? 'topic-name-error' : undefined}
                  className={`enterprise-input w-full p-2.5 mt-1 ${topicErrors.name ? 'input-invalid' : ''}`.trim()}
                  value={topicName}
                  onChange={(e) => {
                    const val = e.target.value
                    setTopicName(val)
                    if (topicErrors.name) {
                      setTopicErrors((prev) => ({ ...prev, name: validateTopicName(val) }))
                    }
                  }}
                  onBlur={() =>
                    setTopicErrors((prev) => ({ ...prev, name: validateTopicName(topicName) }))
                  }
                  placeholder="VD: Machine Learning & LLMs"
                />
                <FieldError id="topic-name-error" error={topicErrors.name} />
              </div>
              <div style={{ flex: '1 1 260px' }}>
                <label className="auth-form-label" htmlFor="topic-desc-input">Mô tả</label>
                <input
                  id="topic-desc-input"
                  type="text"
                  maxLength={BE_LIMITS.TOPIC_DESCRIPTION_MAX}
                  aria-invalid={Boolean(topicErrors.description)}
                  aria-describedby={topicErrors.description ? 'topic-desc-error' : undefined}
                  className={`enterprise-input w-full p-2.5 mt-1 ${topicErrors.description ? 'input-invalid' : ''}`.trim()}
                  value={topicDesc}
                  onChange={(e) => {
                    const val = e.target.value
                    setTopicDesc(val)
                    if (topicErrors.description) {
                      setTopicErrors((prev) => ({
                        ...prev,
                        description: validateLength(val, 'Mô tả chủ đề', {
                          max: BE_LIMITS.TOPIC_DESCRIPTION_MAX,
                        }),
                      }))
                    }
                  }}
                  onBlur={() =>
                    setTopicErrors((prev) => ({
                      ...prev,
                      description: validateLength(topicDesc, 'Mô tả chủ đề', {
                        max: BE_LIMITS.TOPIC_DESCRIPTION_MAX,
                      }),
                    }))
                  }
                />
                <FieldError id="topic-desc-error" error={topicErrors.description} />
              </div>
              <button
                type="submit"
                disabled={savingTopic}
                className="btn btn-primary"
                style={{ marginTop: '24px' }}
              >
                <Plus size={15} aria-hidden="true" />
                <span>{savingTopic ? 'Đang thêm...' : 'Thêm chủ đề'}</span>
              </button>
            </form>
          )}

          {conference.topics.length === 0 ? (
            <EmptyContentCard
              title="Chưa có chủ đề chuyên môn"
              subtitle="Các chủ đề của hội thảo sẽ được hiển thị tại đây để tác giả phân loại bài nộp."
            />
          ) : (
            <div className="table-container">
              <table className="custom-table">
                <thead>
                  <tr>
                    <th>TÊN CHỦ ĐỀ</th>
                    <th>MÔ TẢ</th>
                    <th>TRẠNG THÁI</th>
                    {canManage && <th className="table-col-actions">HÀNH ĐỘNG</th>}
                  </tr>
                </thead>
                <tbody>
                  {conference.topics.map((topic) => (
                    <tr key={topic.id}>
                      <td className="activity-row-title">{topic.name}</td>
                      <td className="text-slate-600">{topic.description || '—'}</td>
                      <td>
                        <span className={`badge ${topic.status === 1 ? 'badge-green' : 'badge-gray'}`}>
                          {topic.status === 1 ? 'Đang hoạt động' : 'Tạm ngưng'}
                        </span>
                      </td>
                      {canManage && (
                        <td className="table-col-actions">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={async () => {
                                try {
                                  await conferencesApi.toggleTopicStatus(
                                    conference.id,
                                    topic.id,
                                    topic.status !== 1,
                                  )
                                  toast.success('Đã cập nhật trạng thái chủ đề.')
                                  await loadConference()
                                } catch (err) {
                                  toast.error(getApiErrorMessage(err))
                                }
                              }}
                            >
                              {topic.status === 1 ? 'Tạm ngưng' : 'Kích hoạt'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm btn-danger-outline"
                              aria-label={`Xóa chủ đề ${topic.name}`}
                              onClick={() =>
                                setConfirmState({
                                  title: 'Xóa chủ đề',
                                  message: `Xác nhận xóa chủ đề "${topic.name}"?`,
                                  action: async () => {
                                    await conferencesApi.deleteTopic(conference.id, topic.id)
                                    toast.success('Đã xóa chủ đề.')
                                    await loadConference()
                                  },
                                })
                              }
                            >
                              <Trash2 size={13} aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'deadlines' && (
        <div className="card space-y-4">
          <div className="card-header">
            <h2 className="card-title">Các Mốc thời hạn (Deadlines)</h2>
          </div>

          {canManage && (
            <form onSubmit={handleAddDeadline} noValidate className="settings-form-grid">
              <div>
                <label className="auth-form-label" htmlFor="dl-type-select">Loại mốc hạn *</label>
                <select
                  id="dl-type-select"
                  className="enterprise-select w-full p-2.5 mt-1"
                  value={deadlineType}
                  onChange={(e) => {
                    const nextType = Number(e.target.value) as DeadlineTypeValue
                    setDeadlineType(nextType)
                    if (deadlineDueDate) {
                      setDeadlineErrors((prev) => ({
                        ...prev,
                        dueDate: validateDeadlineChronology(
                          nextType,
                          deadlineDueDate,
                          conference.deadlines,
                        ),
                      }))
                    }
                  }}
                >
                  {Object.entries(DEADLINE_TYPE_LABELS).map(([val, label]) => (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="auth-form-label" htmlFor="dl-name-input">Tên mốc thời hạn *</label>
                <input
                  id="dl-name-input"
                  type="text"
                  required
                  maxLength={BE_LIMITS.DEADLINE_NAME_MAX}
                  aria-invalid={Boolean(deadlineErrors.name)}
                  aria-describedby={deadlineErrors.name ? 'dl-name-error' : undefined}
                  className={`enterprise-input w-full p-2.5 mt-1 ${deadlineErrors.name ? 'input-invalid' : ''}`.trim()}
                  value={deadlineName}
                  onChange={(e) => {
                    const val = e.target.value
                    setDeadlineName(val)
                    if (deadlineErrors.name) {
                      setDeadlineErrors((prev) => ({
                        ...prev,
                        name:
                          validateRequired(val, 'tên mốc thời hạn') ??
                          validateLength(val, 'Tên mốc thời hạn', {
                            max: BE_LIMITS.DEADLINE_NAME_MAX,
                          }),
                      }))
                    }
                  }}
                  onBlur={() =>
                    setDeadlineErrors((prev) => ({
                      ...prev,
                      name:
                        validateRequired(deadlineName, 'tên mốc thời hạn') ??
                        validateLength(deadlineName, 'Tên mốc thời hạn', {
                          max: BE_LIMITS.DEADLINE_NAME_MAX,
                        }),
                    }))
                  }
                />
                <FieldError id="dl-name-error" error={deadlineErrors.name} />
              </div>
              <div>
                <label className="auth-form-label" htmlFor="dl-due-input">Hạn chót *</label>
                <input
                  id="dl-due-input"
                  type="datetime-local"
                  required
                  aria-invalid={Boolean(deadlineErrors.dueDate)}
                  aria-describedby={deadlineErrors.dueDate ? 'dl-due-error' : undefined}
                  className={`enterprise-input w-full p-2.5 mt-1 ${deadlineErrors.dueDate ? 'input-invalid' : ''}`.trim()}
                  value={deadlineDueDate}
                  onChange={(e) => {
                    const val = e.target.value
                    setDeadlineDueDate(val)
                    if (deadlineErrors.dueDate || val) {
                      setDeadlineErrors((prev) => ({
                        ...prev,
                        dueDate: validateDeadlineChronology(
                          deadlineType,
                          val,
                          conference.deadlines,
                        ),
                      }))
                    }
                  }}
                  onBlur={() =>
                    setDeadlineErrors((prev) => ({
                      ...prev,
                      dueDate: validateDeadlineChronology(
                        deadlineType,
                        deadlineDueDate,
                        conference.deadlines,
                      ),
                    }))
                  }
                />
                <FieldError id="dl-due-error" error={deadlineErrors.dueDate} />
              </div>
              <div>
                <label className="auth-form-label" htmlFor="dl-desc-input">Ghi chú</label>
                <input
                  id="dl-desc-input"
                  type="text"
                  maxLength={BE_LIMITS.DEADLINE_DESCRIPTION_MAX}
                  aria-invalid={Boolean(deadlineErrors.description)}
                  aria-describedby={deadlineErrors.description ? 'dl-desc-error' : undefined}
                  className={`enterprise-input w-full p-2.5 mt-1 ${deadlineErrors.description ? 'input-invalid' : ''}`.trim()}
                  value={deadlineDesc}
                  onChange={(e) => {
                    const val = e.target.value
                    setDeadlineDesc(val)
                    if (deadlineErrors.description) {
                      setDeadlineErrors((prev) => ({
                        ...prev,
                        description: validateLength(val, 'Ghi chú mốc thời hạn', {
                          max: BE_LIMITS.DEADLINE_DESCRIPTION_MAX,
                        }),
                      }))
                    }
                  }}
                  placeholder="Ghi chú ngắn gọn cho mốc thời hạn (tùy chọn)"
                />
                <FieldError id="dl-desc-error" error={deadlineErrors.description} />
              </div>
              <div className="flex justify-end" style={{ gridColumn: '1 / -1' }}>
                <button type="submit" disabled={savingDeadline} className="btn btn-primary">
                  <Plus size={15} aria-hidden="true" />
                  <span>{savingDeadline ? 'Đang thêm...' : 'Thêm mốc thời hạn'}</span>
                </button>
              </div>
            </form>
          )}

          {conference.deadlines.length === 0 ? (
            <EmptyContentCard
              title="Chưa thiết lập mốc thời hạn"
              subtitle="Thêm mốc thời hạn nộp bài, phản biện và công bố kết quả để điều phối tiến độ hội thảo."
            />
          ) : (
            <div className="table-container">
              <table className="custom-table">
                <thead>
                  <tr>
                    <th>LOẠI</th>
                    <th>TÊN MỐC THỜI HẠN</th>
                    <th className="table-col-numeric">THỜI HẠN</th>
                    <th>MÔ TẢ</th>
                    {canManage && <th className="table-col-actions">HÀNH ĐỘNG</th>}
                  </tr>
                </thead>
                <tbody>
                  {conference.deadlines.map((dl) => (
                    <tr key={dl.id}>
                      <td>
                        <span className="badge badge-blue">
                          {DEADLINE_TYPE_LABELS[dl.type] ?? 'Khác'}
                        </span>
                      </td>
                      <td className="activity-row-title">{dl.name}</td>
                      <td className="table-col-numeric text-xs">
                        {new Date(dl.dueDate).toLocaleString('vi-VN')}
                      </td>
                      <td className="text-slate-600">{dl.description || '—'}</td>
                      {canManage && (
                        <td className="table-col-actions">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm btn-danger-outline"
                            aria-label={`Xóa mốc thời hạn ${dl.name}`}
                            onClick={() =>
                              setConfirmState({
                                title: 'Xóa mốc thời hạn',
                                message: `Xác nhận xóa mốc "${dl.name}"?`,
                                action: async () => {
                                  await conferencesApi.deleteDeadline(conference.id, dl.id)
                                  toast.success('Đã xóa mốc thời hạn.')
                                  await loadConference()
                                },
                              })
                            }
                          >
                            <Trash2 size={13} aria-hidden="true" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'criteria' && (
        <form onSubmit={handleSaveCriteria} noValidate className="card space-y-4">
          <div className="card-header">
            <h2 className="card-title">Tiêu chí phản biện hội thảo</h2>
          </div>
          <div>
            <textarea
              id="conf-criteria-textarea"
              rows={6}
              readOnly={!canManage}
              maxLength={BE_LIMITS.CONFERENCE_CRITERIA_MAX}
              aria-invalid={Boolean(criteriaError)}
              aria-describedby={criteriaError ? 'conf-criteria-error' : undefined}
              className={`enterprise-input w-full p-3 ${criteriaError ? 'input-invalid' : ''}`.trim()}
              value={criteriaText}
              onChange={(e) => {
                const val = e.target.value
                setCriteriaText(val)
                if (criteriaError) setCriteriaError(validateCriteriaText(val))
              }}
              onBlur={() => {
                if (canManage && criteriaText.length > 0) {
                  setCriteriaError(validateCriteriaText(criteriaText))
                }
              }}
              placeholder="Chưa có tiêu chí phản biện được thiết lập."
            />
            <FieldError id="conf-criteria-error" error={criteriaError} />
          </div>
          {canManage && (
            <div className="flex justify-end">
              <button type="submit" disabled={savingCriteria} className="btn btn-primary">
                <Save size={15} aria-hidden="true" />
                <span>{savingCriteria ? 'Đang lưu...' : 'Lưu tiêu chí phản biện'}</span>
              </button>
            </div>
          )}
        </form>
      )}

      {showSubmitModal && (
        <div className="ui-dialog-overlay" onClick={() => !submittingPaper && setShowSubmitModal(false)}>
          <div
            className="ui-dialog-panel"
            style={{ maxWidth: '580px', maxHeight: '90vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={`Nộp bài báo vào ${conference.acronym}`}
          >
            <div className="ui-dialog-header">
              <h3 className="ui-dialog-title">Nộp bài báo vào {conference.acronym}</h3>
              <button
                type="button"
                className="ui-dialog-close"
                onClick={() => setShowSubmitModal(false)}
                aria-label="Đóng hộp thoại"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmitPaper} noValidate className="space-y-4">
              <div>
                <label className="auth-form-label" htmlFor="cd-paper-title">Tiêu đề bài báo *</label>
                <input
                  id="cd-paper-title"
                  type="text"
                  required
                  maxLength={BE_LIMITS.PAPER_TITLE_MAX}
                  aria-invalid={Boolean(paperErrors.title)}
                  aria-describedby={paperErrors.title ? 'cd-paper-title-error' : undefined}
                  className={`enterprise-input w-full p-2.5 mt-1 ${paperErrors.title ? 'input-invalid' : ''}`.trim()}
                  value={paperTitle}
                  onChange={(e) => {
                    const val = e.target.value
                    setPaperTitle(val)
                    if (paperErrors.title) {
                      setPaperErrors((prev) => ({
                        ...prev,
                        title: validatePaperField('title', val),
                      }))
                    }
                  }}
                  onBlur={() =>
                    setPaperErrors((prev) => ({ ...prev, title: validatePaperField('title') }))
                  }
                />
                <FieldError id="cd-paper-title-error" error={paperErrors.title} />
              </div>

              <div>
                <label className="auth-form-label" htmlFor="cd-paper-topic">Chủ đề chính</label>
                <select
                  id="cd-paper-topic"
                  className="enterprise-select w-full p-2.5 mt-1"
                  value={paperTopicId}
                  onChange={(e) => setPaperTopicId(e.target.value)}
                >
                  <option value="">-- Chọn chủ đề --</option>
                  {conference.topics
                    .filter((t) => t.status === 1)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="auth-form-label" htmlFor="cd-paper-abstract">Tóm tắt (Abstract) *</label>
                <textarea
                  id="cd-paper-abstract"
                  required
                  rows={4}
                  maxLength={BE_LIMITS.PAPER_ABSTRACT_MAX}
                  aria-invalid={Boolean(paperErrors.abstract)}
                  aria-describedby={paperErrors.abstract ? 'cd-paper-abstract-error' : undefined}
                  className={`enterprise-input w-full p-2.5 mt-1 ${paperErrors.abstract ? 'input-invalid' : ''}`.trim()}
                  value={paperAbstract}
                  onChange={(e) => {
                    const val = e.target.value
                    setPaperAbstract(val)
                    if (paperErrors.abstract) {
                      setPaperErrors((prev) => ({
                        ...prev,
                        abstract: validatePaperField('abstract', val),
                      }))
                    }
                  }}
                  onBlur={() =>
                    setPaperErrors((prev) => ({
                      ...prev,
                      abstract: validatePaperField('abstract'),
                    }))
                  }
                />
                <FieldError id="cd-paper-abstract-error" error={paperErrors.abstract} />
              </div>

              <div>
                <label className="auth-form-label" htmlFor="cd-paper-keywords">
                  Từ khóa (Keywords – cách nhau bằng dấu phẩy)
                </label>
                <input
                  id="cd-paper-keywords"
                  type="text"
                  maxLength={BE_LIMITS.PAPER_KEYWORDS_MAX}
                  aria-invalid={Boolean(paperErrors.keywords)}
                  aria-describedby={paperErrors.keywords ? 'cd-paper-keywords-error' : undefined}
                  className={`enterprise-input w-full p-2.5 mt-1 ${paperErrors.keywords ? 'input-invalid' : ''}`.trim()}
                  value={paperKeywords}
                  onChange={(e) => {
                    const val = e.target.value
                    setPaperKeywords(val)
                    if (paperErrors.keywords) {
                      setPaperErrors((prev) => ({
                        ...prev,
                        keywords: validatePaperField('keywords', val),
                      }))
                    }
                  }}
                  onBlur={() =>
                    setPaperErrors((prev) => ({
                      ...prev,
                      keywords: validatePaperField('keywords'),
                    }))
                  }
                  placeholder="AI, Machine Learning, ..."
                />
                <FieldError id="cd-paper-keywords-error" error={paperErrors.keywords} />
              </div>

              <PaperAuthorsEditor
                idPrefix="cd"
                authors={paperAuthors}
                errors={paperAuthorErrors}
                onChange={setPaperAuthors}
                onErrorsChange={setPaperAuthorErrors}
              />

              <div>
                <label className="auth-form-label" htmlFor="cd-paper-file">Tệp bản thảo PDF (tùy chọn · tối đa 25MB)</label>
                <label
                  className={`btn btn-secondary w-full mt-1 ${paperErrors.file ? 'input-invalid' : ''}`.trim()}
                  style={{ cursor: 'pointer' }}
                >
                  <UploadCloud size={15} aria-hidden="true" />
                  <span>{paperFile ? paperFile.name : 'Chọn tệp PDF bản thảo'}</span>
                  <input
                    id="cd-paper-file"
                    type="file"
                    accept="application/pdf,.pdf"
                    hidden
                    onChange={(e) => {
                      const file = e.target.files?.[0] ?? null
                      setPaperFile(file)
                      setPaperErrors((prev) => ({
                        ...prev,
                        file: validatePaperField('file', file),
                      }))
                    }}
                  />
                </label>
                <FieldError id="cd-paper-file-error" error={paperErrors.file} />
              </div>

              <div className="ui-dialog-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={submittingPaper}
                  onClick={() => setShowSubmitModal(false)}
                >
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary" disabled={submittingPaper}>
                  {submittingPaper ? 'Đang nộp bài...' : 'Nộp bài báo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConferenceFormModal
        isOpen={showEditConferenceModal}
        mode="edit"
        initialConference={conference}
        onClose={() => setShowEditConferenceModal(false)}
        onSubmit={handleUpdateConference}
      />

      <ConfirmDialog
        isOpen={!!confirmState}
        title={confirmState?.title ?? ''}
        message={confirmState?.message ?? ''}
        confirmLabel={confirmState?.confirmLabel}
        variant={confirmState?.variant ?? 'danger'}
        loading={runningConfirm}
        onConfirm={async () => {
          if (!confirmState) return
          setRunningConfirm(true)
          try {
            await confirmState.action()
            setConfirmState(null)
          } catch (err) {
            toast.error(getApiErrorMessage(err))
          } finally {
            setRunningConfirm(false)
          }
        }}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  )
}
