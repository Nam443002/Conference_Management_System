import React, { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  CheckCircle2,
  Copy,
  Download,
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
import { aiApi } from '../api/aiApi'
import { documentsApi } from '../api/documentsApi'
import {
  papersApi,
  type BackendPaperDto,
  type DecisionTypeCode,
} from '../api/papersApi'
import { reviewsApi, type ReviewerCandidateDto } from '../api/reviewsApi'
import { PaperStatusBadge } from '../components/ui/PaperStatusBadge'
import { getApiErrorMessage } from '../types/apiResponse'
import {
  BE_LIMITS,
  focusFirstErrorField,
  hasAnyError,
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
  const isManager =
    userRoles.includes('Administrator') || userRoles.includes('Organizer')

  const [paper, setPaper] = useState<BackendPaperDto | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'abstract' | 'versions' | 'reviews' | 'decisions'>(
    'abstract',
  )

  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [aiProgress, setAiProgress] = useState<string | null>(null)

  const [candidates, setCandidates] = useState<ReviewerCandidateDto[]>([])
  const [selectedReviewerId, setSelectedReviewerId] = useState('')
  const [assignDueDate, setAssignDueDate] = useState('')
  const [assignNote, setAssignNote] = useState('')
  const [assigning, setAssigning] = useState(false)

  const [decisionType, setDecisionType] = useState<DecisionTypeCode>(1)
  const [commentsToAuthor, setCommentsToAuthor] = useState('')
  const [internalNotes, setInternalNotes] = useState('')
  const [savingDecision, setSavingDecision] = useState(false)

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
    const [paperRes, candRes] = await Promise.allSettled([
      papersApi.getById(id),
      isManager
        ? reviewsApi.getReviewerCandidates()
        : Promise.resolve<ReviewerCandidateDto[]>([]),
    ])

    if (paperRes.status === 'fulfilled') {
      setPaper(paperRes.value)
      setLoadError(null)
    } else {
      const msg = getApiErrorMessage(paperRes.reason)
      setLoadError(msg)
      toast.error(msg)
    }

    if (candRes.status === 'fulfilled') {
      setCandidates(candRes.value)
    }

    setLoading(false)
  }, [id, isManager, toast])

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

  const isOwner = paper.submittedByUserId === user?.id || userRoles.includes('Administrator')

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
      toast.warning('Bài báo chưa đính kèm tệp PDF để phân tích bằng Ollama AI.')
      return
    }
    setIsAnalyzing(true)
    setAiProgress('Đang khởi tạo AI job...')
    try {
      const result = await aiApi.analyzeDocument(paper.documentId, {
        onProgress: (job) => setAiProgress(`${job.progress}% – ${job.message}`),
      })
      const updated = await papersApi.saveAiAnalysis(paper.id, {
        aiSummary: result.summary,
        aiConfidence: 90,
      })
      setPaper(updated)
      toast.success('Đã hoàn tất phân tích tài liệu bằng Ollama AI và lưu kết quả.')
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setIsAnalyzing(false)
      setAiProgress(null)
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
    setAssigning(true)
    try {
      await reviewsApi.assignReviewer({
        paperId: paper.id,
        reviewerId: selectedReviewerId,
        dueDate: assignDueDate
          ? new Date(assignDueDate).toISOString()
          : new Date(Date.now() + 14 * 86400_000).toISOString(),
        invitationNote: assignNote.trim() || undefined,
      })
      toast.success('Đã phân công phản biện thành công.')
      setSelectedReviewerId('')
      setAssignNote('')
      setAssignErrors({})
      await loadPaper()
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setAssigning(false)
    }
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
    setSavingDecision(true)
    try {
      const updated = await papersApi.makeDecision(paper.id, {
        decisionType,
        commentsToAuthor: commentsToAuthor.trim() || undefined,
        internalNotes: internalNotes.trim() || undefined,
      })
      setPaper(updated)
      setDecisionErrors({})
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
          {isOwner && paper.status !== 5 && paper.status !== 6 && (
            <>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setShowVersionModal(true)}
              >
                <UploadCloud size={14} aria-hidden="true" />
                <span>Nộp phiên bản mới</span>
              </button>
              {paper.status !== 4 && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm btn-danger-outline"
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
                <span>Phân tích Tài liệu Ollama AI</span>
              </div>
              <div className="paper-ai-body space-y-4">
                {paper.aiSummary ? (
                  <div className="paper-ai-summary-box space-y-2">
                    <p className="text-sm text-slate-700 leading-relaxed">{paper.aiSummary}</p>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        navigator.clipboard.writeText(paper.aiSummary!)
                        toast.success('Đã sao chép bản tóm tắt AI.')
                      }}
                    >
                      <Copy size={13} aria-hidden="true" />
                      <span>Sao chép</span>
                    </button>
                  </div>
                ) : (
                  <p className="activity-row-meta">
                    Chưa có kết quả tóm tắt AI được lưu cho bài báo này.
                  </p>
                )}

                {aiProgress && (
                  <p className="text-xs font-semibold text-blue-600 tabular-nums">{aiProgress}</p>
                )}

                <button
                  type="button"
                  disabled={isAnalyzing || !paper.documentId}
                  onClick={handleRunAiAnalysis}
                  className="btn btn-primary w-full"
                >
                  <Sparkles size={15} aria-hidden="true" />
                  <span>
                    {isAnalyzing
                      ? 'Đang phân tích bằng Ollama...'
                      : paper.documentId
                      ? 'Phân tích PDF bằng Ollama AI'
                      : 'Chưa có tệp PDF để phân tích'}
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

                  <div>
                    <label className="auth-form-label" htmlFor="pd-reviewer-select">
                      Phản biện viên *
                    </label>
                    <select
                      id="pd-reviewer-select"
                      required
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
                      {candidates.map((c) => (
                        <option key={c.userId} value={c.userId}>
                          {c.fullName} ({c.email}) – Đang chấm: {c.activeAssignmentsCount}
                        </option>
                      ))}
                    </select>
                    <FieldError id="pd-reviewer-error" error={assignErrors.reviewerId} />
                  </div>

                  <div>
                    <label className="auth-form-label" htmlFor="pd-assign-due">
                      Hạn hoàn thành phản biện
                    </label>
                    <input
                      id="pd-assign-due"
                      type="date"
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

                  <button type="submit" disabled={assigning} className="btn btn-primary w-full">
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
