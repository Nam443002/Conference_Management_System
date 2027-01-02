import React, { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Edit3,
  FileText,
  Gavel,
  Menu,
  Sparkles,
  UploadCloud,
  UserPlus,
  X,
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../components/ui/ToastProvider'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { ErrorStateBlock } from '../components/ui/ErrorStateBlock'
import { DetailSkeleton } from '../components/ui/LoadingSkeleton'
import { FieldError } from '../components/ui/FieldError'
import { EmptyContentCard } from '../components/EmptyContentCard'
import { aiApi, type DocumentAnalysisResult } from '../api/aiApi'
import { conferencesApi, type TopicDto } from '../api/conferencesApi'
import { documentsApi } from '../api/documentsApi'
import {
  papersApi,
  type BackendPaperDto,
  type DecisionTypeCode,
} from '../api/papersApi'
import { reviewsApi, type ReviewerCandidateDto } from '../api/reviewsApi'
import { PaperStatusBadge } from '../components/ui/PaperStatusBadge'
import { getDeadlineDisplayStatus } from '../utils/deadlineHelper'
import {
  formatAiAnalysisForCopy,
  parseStoredAiSummary,
  serializeAiAnalysis,
} from '../utils/aiAnalysisHelper'
import { getApiErrorMessage } from '../types/apiResponse'
import {
  BE_LIMITS,
  focusFirstErrorField,
  hasAnyError,
  validateCommaSeparatedKeywords,
  validateFile,
  validateLength,
  validateRequired,
} from '../utils/validation'

const DECISION_LABELS: Record<DecisionTypeCode, string> = {
  1: 'Chấp nhận (Accept)',
  2: 'Chỉnh sửa nhỏ (Minor Revision)',
  3: 'Chỉnh sửa lớn (Major Revision)',
  4: 'Từ chối (Reject)',
}

export const PaperDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const toast = useToast()

  const userRoles = user?.roles ?? []

  const [paper, setPaper] = useState<BackendPaperDto | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'abstract' | 'versions' | 'reviews' | 'decisions'>(
    'abstract',
  )

  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [aiProgress, setAiProgress] = useState<string | null>(null)
  const [aiError, setAiError] = useState<string | null>(null)
  const [temporaryAiPreview, setTemporaryAiPreview] = useState<DocumentAnalysisResult | null>(null)

  const [candidates, setCandidates] = useState<ReviewerCandidateDto[]>([])
  const [selectedReviewerId, setSelectedReviewerId] = useState('')
  const [assignDueDate, setAssignDueDate] = useState('')
  const [assignNote, setAssignNote] = useState('')
  const [assigning, setAssigning] = useState(false)
  const [pendingOrgConflictConfirm, setPendingOrgConflictConfirm] = useState(false)

  const [decisionType, setDecisionType] = useState<DecisionTypeCode>(1)
  const [commentsToAuthor, setCommentsToAuthor] = useState('')
  const [internalNotes, setInternalNotes] = useState('')
  const [savingDecision, setSavingDecision] = useState(false)
  const [showDecisionConfirm, setShowDecisionConfirm] = useState(false)

  const [showEditPaperModal, setShowEditPaperModal] = useState(false)
  const [conferenceTopics, setConferenceTopics] = useState<TopicDto[]>([])
  const [editTitle, setEditTitle] = useState('')
  const [editAbstract, setEditAbstract] = useState('')
  const [editKeywords, setEditKeywords] = useState('')
  const [editTopicId, setEditTopicId] = useState('')
  const [savingEditPaper, setSavingEditPaper] = useState(false)
  const [editPaperErrors, setEditPaperErrors] = useState<{
    title?: string | null
    abstract?: string | null
    keywords?: string | null
  }>({})

  const [showVersionModal, setShowVersionModal] = useState(false)
  const [versionFile, setVersionFile] = useState<File | null>(null)
  const [versionNotes, setVersionNotes] = useState('')
  const [uploadingVersion, setUploadingVersion] = useState(false)

  const [showWithdrawConfirm, setShowWithdrawConfirm] = useState(false)
  const [withdrawing, setWithdrawing] = useState(false)

  const [assignErrors, setAssignErrors] = useState<{
    reviewerId?: string | null
    invitationNote?: string | null
  }>({})
  const [decisionErrors, setDecisionErrors] = useState<{
    commentsToAuthor?: string | null
    internalNotes?: string | null
  }>({})
  const [versionErrors, setVersionErrors] = useState<{
    file?: string | null
    notes?: string | null
  }>({})

  const loadPaper = useCallback(async () => {
    if (!id) return
    try {
      const loadedPaper = await papersApi.getById(id)
      setPaper(loadedPaper)
      setLoadError(null)

      if (loadedPaper.canManagePaper) {
        try {
          const candidateList = await reviewsApi.getReviewerCandidates(loadedPaper.id)
          setCandidates(candidateList)
        } catch {
          setCandidates([])
        }
      } else {
        setCandidates([])
      }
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
    void loadPaper()
  }

  useEffect(() => {
    let active = true
    void Promise.resolve().then(() => {
      if (active) void loadPaper()
    })
    return () => {
      active = false
    }
  }, [loadPaper])

  if (loading) {
    return <DetailSkeleton />
  }

  if (loadError || !paper) {
    return (
      <div className="page-container">
        <div className="card">
          {loadError ? (
            <ErrorStateBlock message={loadError} onRetry={handleRetry} />
          ) : (
            <EmptyContentCard
              title="Không tìm thấy bài báo"
              subtitle="Bài báo có thể đã bị xóa hoặc bạn chưa được phân quyền xem bài báo này."
            />
          )}
        </div>
      </div>
    )
  }

  const isManager = Boolean(
    paper.canManagePaper ??
      (userRoles.includes('Administrator') ||
        (userRoles.includes('Organizer') && paper.conferenceCreatedBy === user?.id)),
  )
  const isAdmin = userRoles.includes('Administrator')
  const isOwner = paper.submittedByUserId === user?.id || isAdmin
  const canSaveAiAnalysis = isManager || isOwner

  const isConferenceClosed = paper.conferenceStatus === 5 || paper.conferenceStatus === 6
  const isConferenceDraftOrClosed =
    paper.conferenceStatus === 1 || paper.conferenceStatus === 5 || paper.conferenceStatus === 6
  const submissionDeadlineStatus = getDeadlineDisplayStatus(paper.submissionDeadline)
  const reviewDeadlineStatus = getDeadlineDisplayStatus(paper.reviewDeadline)
  const cameraReadyDeadlineStatus = getDeadlineDisplayStatus(paper.cameraReadyDeadline)

  const canEditPaper =
    isOwner &&
    !isConferenceClosed &&
    (isAdmin || paper.status === 3 || (paper.status === 1 && !submissionDeadlineStatus?.isPassed))

  const completedReviews = paper.reviews.filter((r) => r.status === 4 && r.score !== null && r.score !== undefined)
  const averageReviewScore =
    completedReviews.length > 0
      ? completedReviews.reduce((sum, r) => sum + (r.score ?? 0), 0) / completedReviews.length
      : null
  const activeReviewAssignmentsCount = paper.reviews.filter((r) => r.status !== 3).length
  const parsedStoredAi = parseStoredAiSummary(paper.aiSummary)
  const effectiveAiAnalysis = temporaryAiPreview ?? parsedStoredAi

  const versionUploadDisabledReason = (() => {
    if (isConferenceClosed) return 'Hội thảo đã hoàn tất hoặc lưu trữ.'
    if (paper.status === 2) return 'Bài đang trong quá trình phản biện, không thể tải lên phiên bản đè.'
    if (paper.status === 1 && submissionDeadlineStatus?.isPassed) {
      return `Đã quá hạn nộp bài (${submissionDeadlineStatus.formattedDate}).`
    }
    if (paper.status === 4 && cameraReadyDeadlineStatus?.isPassed) {
      return `Đã quá hạn nộp bản Camera-Ready (${cameraReadyDeadlineStatus.formattedDate}).`
    }
    return null
  })()

  const canShowVersionButton = isOwner && paper.status !== 5 && paper.status !== 6
  const canAssignReviewer =
    isManager &&
    !isConferenceDraftOrClosed &&
    paper.status !== 4 &&
    paper.status !== 5 &&
    paper.status !== 6

  const selectedCandidate = candidates.find((c) => c.userId === selectedReviewerId)
  const isHardCoiCandidate = (c: ReviewerCandidateDto) =>
    c.conflictReason === 'Tác giả nộp bài' || c.conflictReason === 'Đồng tác giả bài báo'

  const handleDownloadPdf = async (documentId: string, fileName: string) => {
    try {
      const blob = await documentsApi.downloadPdf(documentId)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = fileName
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    }
  }

  const handleRunAiAnalysis = async () => {
    if (!paper.documentId) {
      toast.warning('Bài báo chưa đính kèm tệp PDF để phân tích bằng Trợ lý AI.')
      return
    }
    setIsAnalyzing(true)
    setAiError(null)
    setAiProgress('Đang khởi tạo tác vụ phân tích AI...')
    try {
      const result = await aiApi.analyzeDocument(paper.documentId, {
        onProgress: (job) => setAiProgress(`${job.progress}% – ${job.message}`),
      })

      if (canSaveAiAnalysis) {
        const updated = await papersApi.saveAiAnalysis(paper.id, {
          aiSummary: serializeAiAnalysis(result),
        })
        setPaper(updated)
        setTemporaryAiPreview(null)
        toast.success('Đã hoàn tất phân tích tài liệu bằng Trợ lý AI và lưu kết quả.')
      } else {
        setTemporaryAiPreview(result)
        toast.success('Đã hoàn tất phân tích xem nhanh bằng Trợ lý AI.')
      }
    } catch (err) {
      const msg = getApiErrorMessage(err)
      setAiError(msg)
      toast.error(msg)
    } finally {
      setIsAnalyzing(false)
      setAiProgress(null)
    }
  }

  const handleOpenEditPaperModal = async () => {
    setEditTitle(paper.title)
    setEditAbstract(paper.abstract)
    setEditKeywords(paper.keywords ?? '')
    setEditTopicId(paper.primaryTopicId ?? '')
    setEditPaperErrors({})
    setShowEditPaperModal(true)
    try {
      const conf = await conferencesApi.getById(paper.conferenceId)
      setConferenceTopics(conf.topics.filter((t) => t.status === 1))
    } catch {
      setConferenceTopics([])
    }
  }

  const handleSaveEditPaper = async (e: React.FormEvent) => {
    e.preventDefault()
    const nextErrors = {
      title:
        validateRequired(editTitle, 'tiêu đề bài báo') ??
        validateLength(editTitle, 'Tiêu đề bài báo', { max: BE_LIMITS.PAPER_TITLE_MAX }),
      abstract:
        validateRequired(editAbstract, 'tóm tắt (Abstract)') ??
        validateLength(editAbstract, 'Tóm tắt (Abstract)', { max: BE_LIMITS.PAPER_ABSTRACT_MAX }),
      keywords: validateCommaSeparatedKeywords(editKeywords, BE_LIMITS.PAPER_KEYWORDS_MAX),
    }
    setEditPaperErrors(nextErrors)
    if (hasAnyError(nextErrors)) {
      focusFirstErrorField(nextErrors, [
        { field: 'title', id: 'pd-edit-title' },
        { field: 'abstract', id: 'pd-edit-abstract' },
        { field: 'keywords', id: 'pd-edit-keywords' },
      ])
      return
    }
    setSavingEditPaper(true)
    try {
      const updated = await papersApi.update(paper.id, {
        title: editTitle.trim(),
        abstract: editAbstract.trim(),
        keywords: editKeywords.trim() || null,
        primaryTopicId: editTopicId || null,
      })
      setPaper(updated)
      setShowEditPaperModal(false)
      toast.success('Đã cập nhật thông tin bài báo.')
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setSavingEditPaper(false)
    }
  }

  const submitAssignmentRequest = async (confirmOrganizationConflict: boolean) => {
    setAssigning(true)
    try {
      const dueDateIso = assignDueDate
        ? new Date(`${assignDueDate}T23:59:59`).toISOString()
        : new Date(Date.now() + 14 * 86400_000).toISOString()

      await reviewsApi.assignReviewer({
        paperId: paper.id,
        reviewerId: selectedReviewerId,
        dueDate: dueDateIso,
        invitationNote: assignNote.trim() || undefined,
        confirmOrganizationConflict,
      })
      toast.success('Đã phân công phản biện thành công.')
      setSelectedReviewerId('')
      setAssignNote('')
      setAssignErrors({})
      setPendingOrgConflictConfirm(false)
      await loadPaper()
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setAssigning(false)
    }
  }

  const handleAssignReviewer = async (e: React.FormEvent) => {
    e.preventDefault()
    const nextErrors = {
      reviewerId: selectedReviewerId ? null : 'Vui lòng chọn phản biện viên.',
      invitationNote: validateLength(assignNote, 'Lời mời / ghi chú', {
        max: BE_LIMITS.ASSIGN_NOTE_MAX,
      }),
    }
    setAssignErrors(nextErrors)
    if (hasAnyError(nextErrors)) {
      focusFirstErrorField(nextErrors, [
        { field: 'reviewerId', id: 'pd-reviewer-select' },
        { field: 'invitationNote', id: 'pd-assign-note' },
      ])
      return
    }

    if (selectedCandidate?.hasConflictOfInterest && !isHardCoiCandidate(selectedCandidate)) {
      setPendingOrgConflictConfirm(true)
      return
    }

    await submitAssignmentRequest(false)
  }

  const handleMakeDecision = async (e: React.FormEvent) => {
    e.preventDefault()
    const requiresAuthorComment = decisionType !== 1
    const nextErrors = {
      commentsToAuthor: requiresAuthorComment
        ? validateRequired(commentsToAuthor, 'nhận xét gửi tác giả khi yêu cầu chỉnh sửa hoặc từ chối') ??
          validateLength(commentsToAuthor, 'Nhận xét gửi tác giả', {
            max: BE_LIMITS.DECISION_COMMENTS_MAX,
          })
        : validateLength(commentsToAuthor, 'Nhận xét gửi tác giả', {
            max: BE_LIMITS.DECISION_COMMENTS_MAX,
          }),
      internalNotes: validateLength(internalNotes, 'Ghi chú nội bộ', {
        max: BE_LIMITS.DECISION_INTERNAL_NOTES_MAX,
      }),
    }
    setDecisionErrors(nextErrors)
    if (hasAnyError(nextErrors)) {
      focusFirstErrorField(nextErrors, [
        { field: 'commentsToAuthor', id: 'pd-decision-comments' },
        { field: 'internalNotes', id: 'pd-decision-internal' },
      ])
      return
    }
    setShowDecisionConfirm(true)
  }

  const executeMakeDecision = async () => {
    setSavingDecision(true)
    try {
      const updated = await papersApi.makeDecision(paper.id, {
        decisionType,
        commentsToAuthor: commentsToAuthor.trim() || undefined,
        internalNotes: internalNotes.trim() || undefined,
      })
      setPaper(updated)
      setDecisionErrors({})
      setShowDecisionConfirm(false)
      toast.success('Đã lưu quyết định học thuật cho bài báo.')
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setSavingDecision(false)
    }
  }

  const validateVersionPdf = (file: File | null, required: boolean) =>
    validateFile(file, {
      required,
      label: 'Tệp PDF phiên bản mới',
      allowedExtensions: ['.pdf'],
      allowedMimeTypes: ['application/pdf'],
      maxBytes: BE_LIMITS.MAX_PDF_BYTES,
    })

  const handleAddVersion = async (e: React.FormEvent) => {
    e.preventDefault()
    const nextErrors = {
      file: validateVersionPdf(versionFile, true),
      notes: validateLength(versionNotes, 'Ghi chú thay đổi', { max: BE_LIMITS.PAPER_NOTES_MAX }),
    }
    setVersionErrors(nextErrors)
    if (hasAnyError(nextErrors) || !versionFile) {
      focusFirstErrorField(nextErrors, [
        { field: 'file', id: 'pd-version-file' },
        { field: 'notes', id: 'pd-version-notes' },
      ])
      return
    }
    setUploadingVersion(true)
    try {
      const stored = await documentsApi.uploadPdf(versionFile)
      const updated = await papersApi.addVersion(paper.id, {
        documentId: stored.id,
        fileName: stored.originalFileName,
        fileSize: stored.length,
        submissionNotes: versionNotes.trim() || undefined,
      })
      setPaper(updated)
      setShowVersionModal(false)
      setVersionFile(null)
      setVersionNotes('')
      setVersionErrors({})
      toast.success('Đã tải lên phiên bản mới thành công.')
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setUploadingVersion(false)
    }
  }

  const handleWithdraw = async () => {
    setWithdrawing(true)
    try {
      const updated = await papersApi.withdraw(paper.id)
      setPaper(updated)
      setShowWithdrawConfirm(false)
      toast.info('Đã rút bài báo khỏi hội thảo.')
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setWithdrawing(false)
    }
  }

  return (
    <div className="paper-detail-shell">
      <div className="paper-detail-topbar">
        <div className="paper-detail-topbar-left">
          <button
            type="button"
            className="mobile-menu-btn"
            onClick={() => window.dispatchEvent(new CustomEvent('conferenceai:toggle-mobile-sidebar'))}
            aria-label="Mở menu điều hướng"
          >
            <Menu size={18} aria-hidden="true" />
          </button>
          <Link to="/submissions" className="btn btn-secondary btn-sm">
            ← Quay lại Bài nộp
          </Link>
          <span className="paper-detail-code">{paper.code}</span>
          <PaperStatusBadge status={paper.status} />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {paper.documentId && (
            <button
              type="button"
              onClick={() => handleDownloadPdf(paper.documentId!, `${paper.code}.pdf`)}
              className="btn btn-secondary btn-sm"
            >
              <Download size={14} aria-hidden="true" />
              <span>Tải PDF</span>
            </button>
          )}
          {canEditPaper && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => void handleOpenEditPaperModal()}
            >
              <Edit3 size={14} aria-hidden="true" />
              <span>Chỉnh sửa bài báo</span>
            </button>
          )}
          {canShowVersionButton && (
            <>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={Boolean(versionUploadDisabledReason)}
                title={versionUploadDisabledReason ?? undefined}
                onClick={() => setShowVersionModal(true)}
              >
                <UploadCloud size={14} aria-hidden="true" />
                <span>
                  {paper.status === 4 ? 'Nộp bản Camera-Ready' : 'Nộp phiên bản mới'}
                </span>
              </button>
              {paper.status !== 4 && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm btn-danger-outline"
                  disabled={isConferenceClosed}
                  onClick={() => setShowWithdrawConfirm(true)}
                >
                  Rút bài
                </button>
              )}
            </>
          )}
        </div>
      </div>

      <div className="page-container" style={{ flex: 1 }}>
        <div>
          <h1 className="paper-detail-title">{paper.title}</h1>
          <p className="paper-detail-meta">
            Hội thảo: <strong>{paper.conferenceAcronym}</strong> – {paper.conferenceTitle}
            {paper.primaryTopicName ? ` · Chủ đề: ${paper.primaryTopicName}` : ''}
          </p>
        </div>

        <div className="paper-detail-grid">
          <div className="space-y-5">
            <div className="card">
              <h3 className="card-title" style={{ marginBottom: '12px' }}>
                Thông tin tác giả &amp; Metadata
              </h3>
              {paper.authors.length > 0 ? (
                <div className="space-y-1.5 text-sm text-slate-700">
                  {paper.authors.map((a) => (
                    <div key={a.id}>
                      • <strong>{a.fullName}</strong> ({a.email}) – {a.organization}, {a.country}
                      {a.isCorresponding ? ' [Liên hệ chính]' : ''}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">
                  Thông tin tác giả được ẩn theo quy trình phản biện kín hai chiều (Double-blind).
                </p>
              )}
              <div className="activity-row-meta mt-3 tabular-nums">
                Ngày nộp: <strong className="text-slate-900">{new Date(paper.createdAt).toLocaleString('vi-VN')}</strong>
              </div>
              {(submissionDeadlineStatus || reviewDeadlineStatus || cameraReadyDeadlineStatus) && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {submissionDeadlineStatus && (
                    <span
                      className={`badge ${submissionDeadlineStatus.isPassed ? 'badge-red' : 'badge-blue'} tabular-nums`}
                    >
                      <Clock size={12} aria-hidden="true" style={{ marginRight: '4px' }} />
                      Hạn nộp bài: {submissionDeadlineStatus.summaryText}
                    </span>
                  )}
                  {reviewDeadlineStatus && (
                    <span
                      className={`badge ${reviewDeadlineStatus.isPassed ? 'badge-red' : 'badge-amber'} tabular-nums`}
                    >
                      <Clock size={12} aria-hidden="true" style={{ marginRight: '4px' }} />
                      Hạn phản biện: {reviewDeadlineStatus.summaryText}
                    </span>
                  )}
                  {cameraReadyDeadlineStatus && (
                    <span
                      className={`badge ${cameraReadyDeadlineStatus.isPassed ? 'badge-red' : 'badge-green'} tabular-nums`}
                    >
                      <Clock size={12} aria-hidden="true" style={{ marginRight: '4px' }} />
                      Hạn Camera-Ready: {cameraReadyDeadlineStatus.summaryText}
                    </span>
                  )}
                </div>
              )}
              {versionUploadDisabledReason && canShowVersionButton && (
                <div className="ui-warning-banner mt-3" role="status">
                  <AlertTriangle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>{versionUploadDisabledReason}</span>
                </div>
              )}
              {paper.keywords && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {paper.keywords.split(',').map((kw, idx) => (
                    <span key={idx} className="badge badge-gray">
                      {kw.trim()}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="card table-card">
              <div className="paper-tabs-bar" role="tablist" aria-label="Chi tiết bài báo">
                {(
                  [
                    ['abstract', 'Tóm tắt (Abstract)'],
                    ['versions', `Phiên bản (${paper.versions.length})`],
                    ['reviews', `Phản biện (${paper.reviews.length})`],
                    ['decisions', `Quyết định (${paper.decisions.length})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === key}
                    onClick={() => setActiveTab(key)}
                    className={`paper-tab-btn ${activeTab === key ? 'is-active' : ''}`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="paper-tab-body">
                {activeTab === 'abstract' && (
                  <p className="text-sm text-slate-700 leading-relaxed">{paper.abstract}</p>
                )}

                {activeTab === 'versions' && (
                  <div className="space-y-3">
                    {paper.versions.length === 0 ? (
                      <EmptyContentCard
                        title="Chưa có tệp PDF phiên bản nào"
                        subtitle="Tác giả có thể nộp bản thảo PDF mới ở thanh công cụ phía trên."
                      />
                    ) : (
                      paper.versions.map((v) => (
                        <div
                          key={v.id}
                          className="paper-subcard flex items-center justify-between gap-3"
                        >
                          <div style={{ minWidth: 0 }}>
                            <div className="activity-row-title text-sm">
                              Phiên bản v{v.versionNumber} – {v.fileName}
                            </div>
                            <div className="activity-row-meta tabular-nums">
                              {(v.fileSize / 1024).toFixed(1)} KB · {new Date(v.createdAt).toLocaleString('vi-VN')}
                              {v.submissionNotes ? ` · ${v.submissionNotes}` : ''}
                            </div>
                          </div>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleDownloadPdf(v.documentId, v.fileName)}
                          >
                            <Download size={13} aria-hidden="true" />
                            <span>Tải</span>
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {activeTab === 'reviews' && (
                  <div className="space-y-3">
                    {paper.reviews.length === 0 ? (
                      <EmptyContentCard
                        title="Chưa có phản biện nào"
                        subtitle="Các đánh giá từ phản biện viên sẽ hiển thị tại đây theo đúng quy tắc ẩn danh Double-blind."
                      />
                    ) : (
                      paper.reviews.map((rev) => (
                        <div key={rev.assignmentId} className="paper-subcard space-y-2">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="activity-row-title text-sm">
                              {rev.reviewerDisplayName}
                            </span>
                            <div className="flex items-center gap-2">
                              {rev.score !== null && rev.score !== undefined && (
                                <span className="badge badge-blue tabular-nums">
                                  Điểm: {rev.score}/10
                                </span>
                              )}
                              {rev.recommendation && (
                                <span className="badge badge-purple">
                                  {DECISION_LABELS[rev.recommendation]}
                                </span>
                              )}
                            </div>
                          </div>
                          {rev.evaluationSummary && (
                            <p className="text-sm text-slate-700">{rev.evaluationSummary}</p>
                          )}
                          {rev.strengths && (
                            <p className="text-xs text-slate-600">
                              <strong>Điểm mạnh:</strong> {rev.strengths}
                            </p>
                          )}
                          {rev.weaknesses && (
                            <p className="text-xs text-slate-600">
                              <strong>Điểm yếu:</strong> {rev.weaknesses}
                            </p>
                          )}
                          {rev.confidentialCommentsToChair && (
                            <p className="paper-confidential-box">
                              <strong>Ghi chú mật gửi Ban tổ chức:</strong>{' '}
                              {rev.confidentialCommentsToChair}
                            </p>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}

                {activeTab === 'decisions' && (
                  <div className="space-y-3">
                    {paper.decisions.length === 0 ? (
                      <EmptyContentCard
                        title="Chưa có quyết định học thuật"
                        subtitle="Quyết định cuối cùng của Ban tổ chức sẽ được công bố tại mục này."
                      />
                    ) : (
                      paper.decisions.map((d) => (
                        <div key={d.id} className="paper-subcard space-y-1.5">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="badge badge-green">
                              {DECISION_LABELS[d.decisionType]}
                            </span>
                            <span className="activity-row-meta tabular-nums">
                              {new Date(d.decisionDate).toLocaleString('vi-VN')}
                            </span>
                          </div>
                          {d.commentsToAuthor && (
                            <p className="text-sm text-slate-700">{d.commentsToAuthor}</p>
                          )}
                          {d.internalNotes && (
                            <p className="activity-row-meta">Ghi chú nội bộ: {d.internalNotes}</p>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right column: AI + Manager Actions */}
          <div className="space-y-5">
            <div className="ai-panel">
              <div className="ai-panel-header">
                <Sparkles size={17} aria-hidden="true" />
                <span>Trợ lý AI · Phân tích Tài liệu</span>
              </div>
              <div className="paper-ai-body space-y-4">
                {effectiveAiAnalysis ? (
                  <div className="paper-ai-summary-box space-y-3">
                    {temporaryAiPreview && (
                      <span className="badge badge-amber">
                        Xem nhanh cục bộ (không ghi vào hồ sơ bài báo)
                      </span>
                    )}

                    {(effectiveAiAnalysis.documentType || effectiveAiAnalysis.language) && (
                      <div className="flex flex-wrap gap-1.5">
                        {effectiveAiAnalysis.documentType && (
                          <span className="badge badge-blue">
                            Loại: {effectiveAiAnalysis.documentType}
                          </span>
                        )}
                        {effectiveAiAnalysis.language && (
                          <span className="badge badge-gray">
                            Ngôn ngữ: {effectiveAiAnalysis.language}
                          </span>
                        )}
                      </div>
                    )}

                    <p className="text-sm text-slate-700 leading-relaxed">
                      {effectiveAiAnalysis.summary}
                    </p>

                    {effectiveAiAnalysis.topics.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-xs font-semibold text-slate-600">
                          Chủ đề AI đề xuất:
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {effectiveAiAnalysis.topics.map((topic) => (
                            <span key={topic} className="badge badge-purple">
                              {topic}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {effectiveAiAnalysis.keyPoints.length > 0 && (
                      <div className="space-y-1">
                        <div className="text-xs font-semibold text-slate-600">
                          Ý chính nổi bật:
                        </div>
                        <ul className="space-y-1 text-xs text-slate-700" style={{ paddingLeft: '18px' }}>
                          {effectiveAiAnalysis.keyPoints.map((kp, i) => (
                            <li key={i}>{kp}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {effectiveAiAnalysis.risks.length > 0 && (
                      <div className="ai-risk-box space-y-1">
                        <div className="text-xs font-semibold">Điểm cần lưu ý / Rủi ro:</div>
                        <ul className="space-y-1 text-xs" style={{ paddingLeft: '18px' }}>
                          {effectiveAiAnalysis.risks.map((risk, i) => (
                            <li key={i}>{risk}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        navigator.clipboard.writeText(formatAiAnalysisForCopy(effectiveAiAnalysis))
                        toast.success('Đã sao chép kết quả phân tích AI.')
                      }}
                    >
                      <Copy size={13} aria-hidden="true" />
                      <span>Sao chép</span>
                    </button>
                  </div>
                ) : (
                  <p className="activity-row-meta">
                    Chưa có kết quả phân tích AI cho bài báo này.
                  </p>
                )}

                {aiError && (
                  <div className="ai-error-box" role="alert">
                    <AlertTriangle
                      size={16}
                      aria-hidden="true"
                      style={{ color: 'var(--danger)', flexShrink: 0, marginTop: '2px' }}
                    />
                    <div style={{ minWidth: 0 }}>
                      <div className="ai-error-title">Không thể chạy phân tích Trợ lý AI</div>
                      <p className="text-xs text-slate-700 mt-1">{aiError}</p>
                      <p className="ai-error-note">
                        Không ảnh hưởng đến quy trình nộp bài và phản biện thủ công.
                      </p>
                    </div>
                  </div>
                )}

                {aiProgress && (
                  <p className="text-xs font-semibold text-blue-600 tabular-nums">{aiProgress}</p>
                )}

                <button
                  type="button"
                  disabled={isAnalyzing || !paper.documentId}
                  onClick={handleRunAiAnalysis}
                  className="btn btn-ai w-full"
                >
                  <Sparkles size={15} aria-hidden="true" />
                  <span>
                    {isAnalyzing
                      ? 'Đang phân tích bằng Trợ lý AI...'
                      : !paper.documentId
                        ? 'Chưa có tệp PDF để phân tích'
                        : canSaveAiAnalysis
                          ? 'Phân tích PDF bằng Trợ lý AI'
                          : 'Tóm tắt nhanh PDF (Xem thử AI)'}
                  </span>
                </button>
              </div>
            </div>

            {isManager && (
              <>
                <form onSubmit={handleAssignReviewer} noValidate className="card space-y-3">
                  <div className="card-header" style={{ marginBottom: '6px' }}>
                    <h3 className="card-title">
                      <UserPlus size={16} className="icon-primary" aria-hidden="true" />
                      <span>Phân công Phản biện</span>
                    </h3>
                  </div>

                  {!canAssignReviewer && (
                    <div className="ui-warning-banner" role="status">
                      <AlertTriangle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
                      <span>
                        {isConferenceDraftOrClosed
                          ? 'Hội thảo đang ở trạng thái Bản nháp hoặc đã Hoàn tất/Lưu trữ, không thể phân công phản biện.'
                          : 'Bài báo đã có kết quả cuối hoặc đã rút, không thể phân công thêm phản biện.'}
                      </span>
                    </div>
                  )}

                  <div>
                    <label className="auth-form-label" htmlFor="pd-reviewer-select">
                      Phản biện viên *
                    </label>
                    <select
                      id="pd-reviewer-select"
                      required
                      disabled={!canAssignReviewer}
                      aria-invalid={Boolean(assignErrors.reviewerId)}
                      aria-describedby={assignErrors.reviewerId ? 'pd-reviewer-error' : undefined}
                      className={`enterprise-select w-full p-2.5 mt-1 ${assignErrors.reviewerId ? 'input-invalid' : ''}`.trim()}
                      value={selectedReviewerId}
                      onChange={(e) => {
                        const val = e.target.value
                        setSelectedReviewerId(val)
                        if (assignErrors.reviewerId) {
                          setAssignErrors((prev) => ({
                            ...prev,
                            reviewerId: val ? null : 'Vui lòng chọn phản biện viên.',
                          }))
                        }
                      }}
                      onBlur={() =>
                        setAssignErrors((prev) => ({
                          ...prev,
                          reviewerId: selectedReviewerId ? null : 'Vui lòng chọn phản biện viên.',
                        }))
                      }
                    >
                      <option value="">-- Chọn Phản biện viên --</option>
                      {candidates.map((c) => {
                        const hardCoi = isHardCoiCandidate(c)
                        const coiSuffix = c.hasConflictOfInterest
                          ? ` [Cảnh báo COI: ${c.conflictReason}]`
                          : ''
                        return (
                          <option key={c.userId} value={c.userId} disabled={hardCoi}>
                            {c.fullName} ({c.email}) – Đang chấm: {c.activeAssignmentsCount}
                            {coiSuffix}
                          </option>
                        )
                      })}
                    </select>
                    <FieldError id="pd-reviewer-error" error={assignErrors.reviewerId} />
                  </div>

                  {selectedCandidate?.hasConflictOfInterest && (
                    <div className="ui-warning-banner" role="alert">
                      <AlertTriangle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
                      <span>
                        <strong>Cảnh báo xung đột lợi ích (COI):</strong> {selectedCandidate.conflictReason}.
                      </span>
                    </div>
                  )}

                  <div>
                    <label className="auth-form-label" htmlFor="pd-assign-due">
                      Hạn hoàn thành phản biện
                    </label>
                    <input
                      id="pd-assign-due"
                      type="date"
                      disabled={!canAssignReviewer}
                      className="enterprise-input w-full p-2.5 mt-1"
                      value={assignDueDate}
                      onChange={(e) => setAssignDueDate(e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="auth-form-label" htmlFor="pd-assign-note">
                      Lời mời / ghi chú
                    </label>
                    <input
                      id="pd-assign-note"
                      type="text"
                      disabled={!canAssignReviewer}
                      maxLength={BE_LIMITS.ASSIGN_NOTE_MAX}
                      aria-invalid={Boolean(assignErrors.invitationNote)}
                      aria-describedby={
                        assignErrors.invitationNote ? 'pd-assign-note-error' : undefined
                      }
                      className={`enterprise-input w-full p-2.5 mt-1 ${assignErrors.invitationNote ? 'input-invalid' : ''}`.trim()}
                      placeholder="Lời mời / ghi chú (tùy chọn)"
                      value={assignNote}
                      onChange={(e) => {
                        const val = e.target.value
                        setAssignNote(val)
                        if (assignErrors.invitationNote) {
                          setAssignErrors((prev) => ({
                            ...prev,
                            invitationNote: validateLength(val, 'Lời mời / ghi chú', {
                              max: BE_LIMITS.ASSIGN_NOTE_MAX,
                            }),
                          }))
                        }
                      }}
                    />
                    <FieldError id="pd-assign-note-error" error={assignErrors.invitationNote} />
                  </div>

                  <button
                    type="submit"
                    disabled={assigning || !canAssignReviewer}
                    className="btn btn-primary w-full"
                  >
                    <CheckCircle2 size={15} aria-hidden="true" />
                    <span>{assigning ? 'Đang phân công...' : 'Gửi phân công phản biện'}</span>
                  </button>
                </form>

                <form onSubmit={handleMakeDecision} noValidate className="card space-y-3">
                  <div className="card-header" style={{ marginBottom: '6px' }}>
                    <h3 className="card-title">
                      <Gavel size={16} className="icon-primary" aria-hidden="true" />
                      <span>Ra Quyết định Học thuật</span>
                    </h3>
                  </div>

                  <div className="review-summary-box">
                    <div className="review-summary-stat">
                      <span className="review-summary-label">Điểm trung bình</span>
                      <span className="review-summary-value tabular-nums">
                        {averageReviewScore !== null ? `${averageReviewScore.toFixed(1)}/10` : 'Chưa có'}
                      </span>
                    </div>
                    <div className="review-summary-stat">
                      <span className="review-summary-label">Tiến độ hoàn tất</span>
                      <span className="review-summary-value tabular-nums">
                        {completedReviews.length}/{activeReviewAssignmentsCount} phiếu
                      </span>
                    </div>
                  </div>

                  <div>
                    <label className="auth-form-label" htmlFor="pd-decision-type">
                      Quyết định *
                    </label>
                    <select
                      id="pd-decision-type"
                      className="enterprise-select w-full p-2.5 mt-1"
                      value={decisionType}
                      onChange={(e) => {
                        const next = Number(e.target.value) as DecisionTypeCode
                        setDecisionType(next)
                        if (next === 1 && decisionErrors.commentsToAuthor) {
                          setDecisionErrors((prev) => ({ ...prev, commentsToAuthor: null }))
                        }
                      }}
                    >
                      {Object.entries(DECISION_LABELS).map(([val, label]) => (
                        <option key={val} value={val}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="auth-form-label" htmlFor="pd-decision-comments">
                      Nhận xét gửi tác giả {decisionType !== 1 ? '*' : ''}
                    </label>
                    <textarea
                      id="pd-decision-comments"
                      rows={3}
                      maxLength={BE_LIMITS.DECISION_COMMENTS_MAX}
                      aria-invalid={Boolean(decisionErrors.commentsToAuthor)}
                      aria-describedby={
                        decisionErrors.commentsToAuthor ? 'pd-decision-comments-error' : undefined
                      }
                      className={`enterprise-input w-full p-2.5 mt-1 ${decisionErrors.commentsToAuthor ? 'input-invalid' : ''}`.trim()}
                      placeholder="Nhận xét gửi tác giả..."
                      value={commentsToAuthor}
                      onChange={(e) => {
                        const val = e.target.value
                        setCommentsToAuthor(val)
                        if (decisionErrors.commentsToAuthor) {
                          setDecisionErrors((prev) => ({
                            ...prev,
                            commentsToAuthor:
                              decisionType !== 1
                                ? validateRequired(val, 'nhận xét gửi tác giả') ??
                                  validateLength(val, 'Nhận xét gửi tác giả', {
                                    max: BE_LIMITS.DECISION_COMMENTS_MAX,
                                  })
                                : validateLength(val, 'Nhận xét gửi tác giả', {
                                    max: BE_LIMITS.DECISION_COMMENTS_MAX,
                                  }),
                          }))
                        }
                      }}
                    />
                    <FieldError
                      id="pd-decision-comments-error"
                      error={decisionErrors.commentsToAuthor}
                    />
                  </div>

                  <div>
                    <label className="auth-form-label" htmlFor="pd-decision-internal">
                      Ghi chú nội bộ
                    </label>
                    <input
                      id="pd-decision-internal"
                      type="text"
                      maxLength={BE_LIMITS.DECISION_INTERNAL_NOTES_MAX}
                      aria-invalid={Boolean(decisionErrors.internalNotes)}
                      aria-describedby={
                        decisionErrors.internalNotes ? 'pd-decision-internal-error' : undefined
                      }
                      className={`enterprise-input w-full p-2.5 mt-1 ${decisionErrors.internalNotes ? 'input-invalid' : ''}`.trim()}
                      placeholder="Ghi chú nội bộ..."
                      value={internalNotes}
                      onChange={(e) => {
                        const val = e.target.value
                        setInternalNotes(val)
                        if (decisionErrors.internalNotes) {
                          setDecisionErrors((prev) => ({
                            ...prev,
                            internalNotes: validateLength(val, 'Ghi chú nội bộ', {
                              max: BE_LIMITS.DECISION_INTERNAL_NOTES_MAX,
                            }),
                          }))
                        }
                      }}
                    />
                    <FieldError
                      id="pd-decision-internal-error"
                      error={decisionErrors.internalNotes}
                    />
                  </div>

                  <button type="submit" disabled={savingDecision} className="btn btn-primary w-full">
                    {savingDecision ? 'Đang lưu...' : 'Xác nhận quyết định'}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </div>

      {showEditPaperModal && (
        <div className="ui-dialog-overlay" onClick={() => !savingEditPaper && setShowEditPaperModal(false)}>
          <div
            className="ui-dialog-panel"
            style={{ maxWidth: '580px', maxHeight: '90vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={`Chỉnh sửa bài báo ${paper.code}`}
          >
            <div className="ui-dialog-header">
              <h3 className="ui-dialog-title">Chỉnh sửa thông tin bài báo {paper.code}</h3>
              <button
                type="button"
                className="ui-dialog-close"
                disabled={savingEditPaper}
                onClick={() => setShowEditPaperModal(false)}
                aria-label="Đóng hộp thoại"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={handleSaveEditPaper} noValidate className="space-y-4">
              <div>
                <label className="auth-form-label" htmlFor="pd-edit-title">
                  Tiêu đề bài báo *
                </label>
                <input
                  id="pd-edit-title"
                  type="text"
                  required
                  maxLength={BE_LIMITS.PAPER_TITLE_MAX}
                  aria-invalid={Boolean(editPaperErrors.title)}
                  aria-describedby={editPaperErrors.title ? 'pd-edit-title-error' : undefined}
                  className={`enterprise-input w-full p-2.5 mt-1 ${editPaperErrors.title ? 'input-invalid' : ''}`.trim()}
                  value={editTitle}
                  onChange={(e) => {
                    const val = e.target.value
                    setEditTitle(val)
                    if (editPaperErrors.title) {
                      setEditPaperErrors((prev) => ({
                        ...prev,
                        title:
                          validateRequired(val, 'tiêu đề bài báo') ??
                          validateLength(val, 'Tiêu đề bài báo', {
                            max: BE_LIMITS.PAPER_TITLE_MAX,
                          }),
                      }))
                    }
                  }}
                />
                <FieldError id="pd-edit-title-error" error={editPaperErrors.title} />
              </div>

              <div>
                <label className="auth-form-label" htmlFor="pd-edit-topic">
                  Chủ đề chính
                </label>
                <select
                  id="pd-edit-topic"
                  className="enterprise-select w-full p-2.5 mt-1"
                  value={editTopicId}
                  onChange={(e) => setEditTopicId(e.target.value)}
                >
                  <option value="">-- Chọn chủ đề --</option>
                  {conferenceTopics.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="auth-form-label" htmlFor="pd-edit-abstract">
                  Tóm tắt (Abstract) *
                </label>
                <textarea
                  id="pd-edit-abstract"
                  required
                  rows={5}
                  maxLength={BE_LIMITS.PAPER_ABSTRACT_MAX}
                  aria-invalid={Boolean(editPaperErrors.abstract)}
                  aria-describedby={editPaperErrors.abstract ? 'pd-edit-abstract-error' : undefined}
                  className={`enterprise-input w-full p-2.5 mt-1 ${editPaperErrors.abstract ? 'input-invalid' : ''}`.trim()}
                  value={editAbstract}
                  onChange={(e) => {
                    const val = e.target.value
                    setEditAbstract(val)
                    if (editPaperErrors.abstract) {
                      setEditPaperErrors((prev) => ({
                        ...prev,
                        abstract:
                          validateRequired(val, 'tóm tắt (Abstract)') ??
                          validateLength(val, 'Tóm tắt (Abstract)', {
                            max: BE_LIMITS.PAPER_ABSTRACT_MAX,
                          }),
                      }))
                    }
                  }}
                />
                <FieldError id="pd-edit-abstract-error" error={editPaperErrors.abstract} />
              </div>

              <div>
                <label className="auth-form-label" htmlFor="pd-edit-keywords">
                  Từ khóa (Keywords – cách nhau bằng dấu phẩy)
                </label>
                <input
                  id="pd-edit-keywords"
                  type="text"
                  maxLength={BE_LIMITS.PAPER_KEYWORDS_MAX}
                  aria-invalid={Boolean(editPaperErrors.keywords)}
                  aria-describedby={editPaperErrors.keywords ? 'pd-edit-keywords-error' : undefined}
                  className={`enterprise-input w-full p-2.5 mt-1 ${editPaperErrors.keywords ? 'input-invalid' : ''}`.trim()}
                  value={editKeywords}
                  onChange={(e) => {
                    const val = e.target.value
                    setEditKeywords(val)
                    if (editPaperErrors.keywords) {
                      setEditPaperErrors((prev) => ({
                        ...prev,
                        keywords: validateCommaSeparatedKeywords(val, BE_LIMITS.PAPER_KEYWORDS_MAX),
                      }))
                    }
                  }}
                />
                <FieldError id="pd-edit-keywords-error" error={editPaperErrors.keywords} />
              </div>

              <div className="ui-dialog-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={savingEditPaper}
                  onClick={() => setShowEditPaperModal(false)}
                >
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingEditPaper}>
                  {savingEditPaper ? 'Đang lưu...' : 'Lưu thay đổi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showVersionModal && (
        <div className="ui-dialog-overlay" onClick={() => !uploadingVersion && setShowVersionModal(false)}>
          <div
            className="ui-dialog-panel"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Nộp phiên bản bản thảo mới"
          >
            <div className="ui-dialog-header">
              <h3 className="ui-dialog-title">Nộp phiên bản bản thảo mới</h3>
              <button
                type="button"
                className="ui-dialog-close"
                onClick={() => setShowVersionModal(false)}
                aria-label="Đóng hộp thoại"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={handleAddVersion} noValidate className="space-y-4">
              <div>
                <label className="auth-form-label" htmlFor="pd-version-file">
                  Tệp PDF phiên bản mới * (tối đa 25MB)
                </label>
                <label
                  className={`btn btn-secondary w-full mt-1 ${versionErrors.file ? 'input-invalid' : ''}`.trim()}
                  style={{ cursor: 'pointer' }}
                >
                  <FileText size={15} aria-hidden="true" />
                  <span>{versionFile ? versionFile.name : 'Chọn tệp PDF mới'}</span>
                  <input
                    id="pd-version-file"
                    type="file"
                    accept="application/pdf,.pdf"
                    hidden
                    onChange={(e) => {
                      const file = e.target.files?.[0] ?? null
                      setVersionFile(file)
                      setVersionErrors((prev) => ({
                        ...prev,
                        file: validateVersionPdf(file, false),
                      }))
                    }}
                  />
                </label>
                <FieldError id="pd-version-file-error" error={versionErrors.file} />
              </div>
              <div>
                <label className="auth-form-label" htmlFor="pd-version-notes">
                  Ghi chú thay đổi
                </label>
                <textarea
                  id="pd-version-notes"
                  rows={3}
                  maxLength={BE_LIMITS.PAPER_NOTES_MAX}
                  aria-invalid={Boolean(versionErrors.notes)}
                  aria-describedby={versionErrors.notes ? 'pd-version-notes-error' : undefined}
                  className={`enterprise-input w-full p-2.5 mt-1 ${versionErrors.notes ? 'input-invalid' : ''}`.trim()}
                  placeholder="Ghi chú thay đổi ở phiên bản mới..."
                  value={versionNotes}
                  onChange={(e) => {
                    const val = e.target.value
                    setVersionNotes(val)
                    if (versionErrors.notes) {
                      setVersionErrors((prev) => ({
                        ...prev,
                        notes: validateLength(val, 'Ghi chú thay đổi', {
                          max: BE_LIMITS.PAPER_NOTES_MAX,
                        }),
                      }))
                    }
                  }}
                />
                <FieldError id="pd-version-notes-error" error={versionErrors.notes} />
              </div>
              <div className="ui-dialog-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={uploadingVersion}
                  onClick={() => setShowVersionModal(false)}
                >
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary" disabled={uploadingVersion}>
                  {uploadingVersion ? 'Đang tải lên...' : 'Cập nhật phiên bản'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={showDecisionConfirm}
        title="Xác nhận quyết định học thuật"
        message={`Ban hành quyết định "${DECISION_LABELS[decisionType]}" cho bài báo ${paper.code}? Quyết định này sẽ cập nhật trạng thái chính thức, thông báo cho tác giả và khóa chỉnh sửa các phiếu phản biện hiện có.`}
        confirmLabel="Ban hành quyết định"
        variant={decisionType === 4 ? 'danger' : 'warning'}
        loading={savingDecision}
        onConfirm={() => void executeMakeDecision()}
        onCancel={() => setShowDecisionConfirm(false)}
      />

      <ConfirmDialog
        isOpen={pendingOrgConflictConfirm}
        title="Cảnh báo xung đột lợi ích (COI)"
        message={`Phản biện viên ${selectedCandidate?.fullName ?? ''} có dấu hiệu xung đột lợi ích: ${selectedCandidate?.conflictReason ?? ''}. Bạn có chắc chắn vẫn muốn phân công?`}
        confirmLabel="Xác nhận vẫn phân công"
        variant="warning"
        loading={assigning}
        onConfirm={() => void submitAssignmentRequest(true)}
        onCancel={() => setPendingOrgConflictConfirm(false)}
      />

      <ConfirmDialog
        isOpen={showWithdrawConfirm}
        title="Xác nhận rút bài báo"
        message={`Bạn chắc chắn muốn rút bài báo ${paper.code} khỏi hội thảo?`}
        confirmLabel="Xác nhận rút bài"
        variant="danger"
        loading={withdrawing}
        onConfirm={handleWithdraw}
        onCancel={() => setShowWithdrawConfirm(false)}
      />
    </div>
  )
}
