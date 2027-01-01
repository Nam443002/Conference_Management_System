import React, { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  CheckCircle2,
  Copy,
  Download,
  FileText,
  Gavel,
  Sparkles,
  UploadCloud,
  UserPlus,
  X,
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../components/ui/ToastProvider'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { ErrorStateBlock } from '../components/ui/ErrorStateBlock'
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

  if (loading || loadError || !paper) {
    return (
      <div className="page-container">
        <div className="card" style={{ padding: '48px', textAlign: 'center' }}>
          {loading ? (
            <p style={{ color: '#64748b' }}>Đang nạp chi tiết bài báo...</p>
          ) : loadError ? (
            <ErrorStateBlock message={loadError} onRetry={handleRetry} />
          ) : (
            <p style={{ color: '#64748b' }}>Không tìm thấy bài báo.</p>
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
      toast.warning('Bài báo chưa đính kèm tệp PDF để phân tích bằng Trợ lý AI.')
      return
    }
    setIsAnalyzing(true)
    setAiProgress('Đang khởi tạo tiến trình phân tích...')
    try {
      const result = await aiApi.analyzeDocument(paper.documentId, {
        onProgress: (job) => setAiProgress(`${job.progress}% – ${job.message}`),
      })
      const updated = await papersApi.saveAiAnalysis(paper.id, {
        aiSummary: result.summary,
        aiConfidence: 90,
      })
      setPaper(updated)
      toast.success('Đã hoàn tất phân tích tài liệu bằng Trợ lý AI và lưu kết quả.')
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setIsAnalyzing(false)
      setAiProgress(null)
    }
  }

  const handleAssignReviewer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedReviewerId) return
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
      await loadPaper()
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setAssigning(false)
    }
  }

  const handleMakeDecision = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingDecision(true)
    try {
      const updated = await papersApi.makeDecision(paper.id, {
        decisionType,
        commentsToAuthor: commentsToAuthor.trim() || undefined,
        internalNotes: internalNotes.trim() || undefined,
      })
      setPaper(updated)
      toast.success('Đã lưu quyết định học thuật cho bài báo.')
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setSavingDecision(false)
    }
  }

  const handleAddVersion = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!versionFile) {
      toast.warning('Vui lòng chọn tệp PDF phiên bản mới.')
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
    <div className="page-container swiss-page">
      {/* Utility Bar */}
      <div className="swiss-reader-utility">
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <Link to="/submissions" className="btn btn-secondary btn-sm">
            ← Danh mục Bài nộp
          </Link>
          <span className="font-mono-code font-semibold" style={{ color: 'var(--primary)' }}>
            {paper.code}
          </span>
          <PaperStatusBadge status={paper.status} />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {paper.documentId && (
            <button
              type="button"
              onClick={() => handleDownloadPdf(paper.documentId!, `${paper.code}.pdf`)}
              className="btn btn-secondary btn-sm"
            >
              <Download size={14} />
              <span>Tải bản thảo PDF</span>
            </button>
          )}
          {isOwner && paper.status !== 5 && paper.status !== 6 && (
            <>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setShowVersionModal(true)}
              >
                <UploadCloud size={14} />
                <span>Nộp phiên bản mới</span>
              </button>
              {paper.status !== 4 && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ color: 'var(--danger)' }}
                  onClick={() => setShowWithdrawConfirm(true)}
                >
                  Rút bài
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Unified 2-Pane Architectural Sheet: Manuscript Reader + Terracotta Trợ lý AI Marginalia */}
      <section className="swiss-sheet-grid">
        <article className="swiss-manuscript-pane">
          <div className="swiss-kicker">
            {paper.conferenceAcronym} · {(paper.primaryTopicName || 'BẢN THẢO KHOA HỌC').toUpperCase()} · NỘP NGÀY{' '}
            {new Date(paper.createdAt).toLocaleDateString('vi-VN')}
          </div>
          <h1 className="paper-detail-title">{paper.title}</h1>
          <p className="paper-authors-italic">
            {paper.authors.length > 0
              ? paper.authors.map((a) => `${a.fullName}${a.isCorresponding ? ' *' : ''}`).join(', ')
              : 'Thông tin tác giả được ẩn theo quy trình phản biện kín hai chiều (Double-blind).'}
          </p>

          <div className="paper-detail-tabs">
            {(
              [
                ['abstract', 'Tóm tắt (Abstract)'],
                ['versions', `Phiên bản bản thảo (${paper.versions.length})`],
                ['reviews', `Phiếu phản biện kín (${paper.reviews.length})`],
                ['decisions', `Quyết định (${paper.decisions.length})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`paper-detail-tab ${activeTab === key ? 'active' : ''}`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="swiss-reader-body">
            {activeTab === 'abstract' && (
              <>
                <p className="paper-abstract-serif">{paper.abstract}</p>
                <div className="paper-meta-table">
                  <div className="paper-meta-row">
                    <span className="paper-meta-key">MÃ BẢN THẢO</span>
                    <span className="font-mono-code font-semibold" style={{ color: 'var(--primary)' }}>
                      {paper.code}
                    </span>
                  </div>
                  <div className="paper-meta-row">
                    <span className="paper-meta-key">HỘI THẢO</span>
                    <span>
                      <span className="conf-pill">{paper.conferenceAcronym}</span>{' '}
                      <span className="text-xs text-slate-600">{paper.conferenceTitle}</span>
                    </span>
                  </div>
                  <div className="paper-meta-row">
                    <span className="paper-meta-key">CHỦ ĐỀ</span>
                    <span className="text-xs">{paper.primaryTopicName || 'Chưa phân chủ đề'}</span>
                  </div>
                  <div className="paper-meta-row">
                    <span className="paper-meta-key">NGÀY TIẾP NHẬN</span>
                    <span className="font-mono-code text-xs">
                      {new Date(paper.createdAt).toLocaleString('vi-VN')}
                    </span>
                  </div>
                  {paper.keywords && (
                    <div className="paper-meta-row">
                      <span className="paper-meta-key">TỪ KHÓA</span>
                      <div className="flex flex-wrap gap-1.5">
                        {paper.keywords.split(',').map((kw, idx) => (
                          <span key={idx} className="conf-pill">
                            {kw.trim()}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

                {activeTab === 'versions' && (
                  <div className="activity-list">
                    {paper.versions.length === 0 ? (
                      <p className="text-sm text-slate-500">Chưa có tệp PDF phiên bản nào được đính kèm.</p>
                    ) : (
                      paper.versions.map((v) => (
                        <div key={v.id} className="activity-row">
                          <div style={{ minWidth: 0 }}>
                            <div className="font-semibold text-sm text-slate-900">
                              Phiên bản v{v.versionNumber} – {v.fileName}
                            </div>
                            <div className="text-xs text-slate-500 tabular-nums">
                              {(v.fileSize / 1024).toFixed(1)} KB · {new Date(v.createdAt).toLocaleString('vi-VN')}
                              {v.submissionNotes ? ` · ${v.submissionNotes}` : ''}
                            </div>
                          </div>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleDownloadPdf(v.documentId, v.fileName)}
                          >
                            <Download size={13} />
                            <span>Tải</span>
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {activeTab === 'reviews' && (
                  <div className="activity-list">
                    {paper.reviews.length === 0 ? (
                      <p className="text-sm text-slate-500">Chưa có phản biện nào cho bài báo này.</p>
                    ) : (
                      paper.reviews.map((rev) => (
                        <div key={rev.assignmentId} className="activity-row activity-row--stack">
                          <div className="flex items-center justify-between gap-2 flex-wrap w-full">
                            <span className="font-semibold text-sm text-slate-900">
                              {rev.reviewerDisplayName}
                            </span>
                            <div className="flex items-center gap-2">
                              {rev.score !== null && rev.score !== undefined && (
                                <span className="badge badge-blue">
                                  <span className="badge-dot" aria-hidden="true" />
                                  Điểm: {rev.score}/10
                                </span>
                              )}
                              {rev.recommendation && (
                                <span className="badge badge-purple">
                                  <span className="badge-dot" aria-hidden="true" />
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
                            <p className="text-xs text-amber-900 ai-summary-box">
                              <strong>Ghi chú mật gửi Ban tổ chức:</strong> {rev.confidentialCommentsToChair}
                            </p>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}

                {activeTab === 'decisions' && (
                  <div className="activity-list">
                    {paper.decisions.length === 0 ? (
                      <p className="text-sm text-slate-500">Chưa có quyết định học thuật nào.</p>
                    ) : (
                      paper.decisions.map((d) => (
                        <div key={d.id} className="activity-row activity-row--stack">
                          <div className="flex items-center justify-between w-full">
                            <span className="badge badge-green">
                              <span className="badge-dot" aria-hidden="true" />
                              {DECISION_LABELS[d.decisionType]}
                            </span>
                            <span className="text-xs text-slate-500 tabular-nums">
                              {new Date(d.decisionDate).toLocaleString('vi-VN')}
                            </span>
                          </div>
                          {d.commentsToAuthor && (
                            <p className="text-sm text-slate-700">{d.commentsToAuthor}</p>
                          )}
                          {d.internalNotes && (
                            <p className="text-xs text-slate-500">Ghi chú nội bộ: {d.internalNotes}</p>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}
          </div>
        </article>

        {/* Right Terracotta Trợ lý AI Marginalia */}
        <aside className="swiss-ai-marginalia">
          <div className="space-y-4">
            <div className="swiss-ai-head">
              <span className="swiss-ai-kicker">
                <Sparkles size={14} aria-hidden="true" />
                <span>TRỢ LÝ AI · GHI CHÚ LỀ TỰ ĐỘNG</span>
              </span>
              <span className="font-mono-code text-xs text-slate-500">AI Workspace</span>
            </div>

            <div className="swiss-ai-note-card">
              <div className="swiss-ai-note-title">TÓM TẮT ĐÓNG GÓP CHÍNH</div>
              {paper.aiSummary ? (
                <p className="text-sm leading-relaxed text-slate-800">{paper.aiSummary}</p>
              ) : (
                <p className="text-xs text-slate-500 leading-relaxed">
                  Chưa có ghi chú tóm tắt từ Trợ lý AI cho bản thảo này. Nhấn nút bên dưới để phân tích tệp PDF.
                </p>
              )}
            </div>

            {aiProgress && (
              <p className="font-mono-code text-xs" style={{ color: 'var(--ai-accent)' }}>
                {aiProgress}
              </p>
            )}
          </div>

          <div className="space-y-3">
            {paper.aiSummary && (
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    navigator.clipboard.writeText(paper.aiSummary!)
                    toast.success('Đã sao chép ghi chú từ Trợ lý AI.')
                  }}
                >
                  <Copy size={13} />
                  <span>Sao chép</span>
                </button>
              </div>
            )}

            <button
              type="button"
              disabled={isAnalyzing || !paper.documentId}
              onClick={handleRunAiAnalysis}
              className="btn btn-ai w-full"
            >
              <Sparkles size={15} />
              <span>
                {isAnalyzing
                  ? 'Đang phân tích bằng Trợ lý AI...'
                  : paper.documentId
                    ? 'Phân tích lại PDF bằng Trợ lý AI'
                    : 'Chưa có tệp PDF để phân tích'}
              </span>
            </button>
          </div>
        </aside>
      </section>

      {isManager && (
        <div className="charts-grid-2">
          <form onSubmit={handleAssignReviewer} className="card space-y-3">
            <div className="card-header" style={{ marginBottom: '6px' }}>
              <h3 className="card-title">
                <UserPlus size={16} style={{ color: 'var(--primary)' }} />
                <span>Phân công Phản biện</span>
              </h3>
            </div>

            <select
              required
              className="enterprise-select w-full p-2.5"
              value={selectedReviewerId}
              onChange={(e) => setSelectedReviewerId(e.target.value)}
            >
              <option value="">-- Chọn Phản biện viên --</option>
              {candidates.map((c) => (
                <option key={c.userId} value={c.userId}>
                  {c.fullName} ({c.email}) – Đang chấm: {c.activeAssignmentsCount}
                </option>
              ))}
            </select>

            <input
              type="date"
              className="enterprise-input w-full p-2.5"
              value={assignDueDate}
              onChange={(e) => setAssignDueDate(e.target.value)}
            />

            <input
              type="text"
              className="enterprise-input w-full p-2.5"
              placeholder="Lời mời / ghi chú (tùy chọn)"
              value={assignNote}
              onChange={(e) => setAssignNote(e.target.value)}
            />

            <button type="submit" disabled={assigning} className="btn btn-primary w-full">
              <CheckCircle2 size={15} />
              <span>{assigning ? 'Đang phân công...' : 'Gửi phân công phản biện'}</span>
            </button>
          </form>

          <form onSubmit={handleMakeDecision} className="card space-y-3">
            <div className="card-header" style={{ marginBottom: '6px' }}>
              <h3 className="card-title">
                <Gavel size={16} style={{ color: 'var(--primary)' }} />
                <span>Ra Quyết định Học thuật</span>
              </h3>
            </div>

            <select
              className="enterprise-select w-full p-2.5"
              value={decisionType}
              onChange={(e) => setDecisionType(Number(e.target.value) as DecisionTypeCode)}
            >
              {Object.entries(DECISION_LABELS).map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>

            <textarea
              rows={3}
              className="enterprise-input w-full p-2.5"
              placeholder="Nhận xét gửi tác giả..."
              value={commentsToAuthor}
              onChange={(e) => setCommentsToAuthor(e.target.value)}
            />

            <input
              type="text"
              className="enterprise-input w-full p-2.5"
              placeholder="Ghi chú nội bộ..."
              value={internalNotes}
              onChange={(e) => setInternalNotes(e.target.value)}
            />

            <button type="submit" disabled={savingDecision} className="btn btn-primary w-full">
              {savingDecision ? 'Đang lưu...' : 'Xác nhận quyết định'}
            </button>
          </form>
        </div>
      )}

      {showVersionModal && (
        <div className="ui-dialog-overlay" onClick={() => !uploadingVersion && setShowVersionModal(false)}>
          <div className="ui-dialog-panel" onClick={(e) => e.stopPropagation()}>
            <div className="ui-dialog-header">
              <h3 className="ui-dialog-title">Nộp phiên bản bản thảo mới</h3>
              <button
                type="button"
                className="ui-dialog-close"
                onClick={() => setShowVersionModal(false)}
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleAddVersion} className="space-y-4">
              <label className="btn btn-secondary w-full" style={{ cursor: 'pointer' }}>
                <FileText size={15} />
                <span>{versionFile ? versionFile.name : 'Chọn tệp PDF mới'}</span>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  hidden
                  onChange={(e) => setVersionFile(e.target.files?.[0] ?? null)}
                />
              </label>
              <textarea
                rows={3}
                className="enterprise-input w-full p-2.5"
                placeholder="Ghi chú thay đổi ở phiên bản mới..."
                value={versionNotes}
                onChange={(e) => setVersionNotes(e.target.value)}
              />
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
