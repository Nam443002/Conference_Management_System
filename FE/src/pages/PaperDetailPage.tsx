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
    <div style={{ backgroundColor: '#f8fafc', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <div
        style={{
          backgroundColor: '#ffffff',
          borderBottom: '1px solid #e2e8f0',
          padding: '14px 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px' }}>
          <button
            type="button"
            className="mobile-menu-btn"
            onClick={() => window.dispatchEvent(new CustomEvent('conferenceai:toggle-mobile-sidebar'))}
            aria-label="Mở menu điều hướng"
          >
            <Menu size={18} />
          </button>
          <Link to="/submissions" className="btn btn-secondary btn-sm">
            ← Quay lại Bài nộp
          </Link>
          <span className="font-mono-code font-bold text-slate-700">{paper.code}</span>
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
                <UploadCloud size={14} />
                <span>Nộp phiên bản mới</span>
              </button>
              {paper.status !== 4 && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ color: '#DC2626' }}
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
          <h1 style={{ fontSize: '24px', fontWeight: 700, color: '#0f172a', lineHeight: 1.35 }}>
            {paper.title}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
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
              <div className="text-xs text-slate-500 mt-3 tabular-nums">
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

            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
              <div className="flex border-b border-slate-200 bg-slate-50" style={{ overflowX: 'auto' }}>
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
                    onClick={() => setActiveTab(key)}
                    style={{
                      padding: '12px 18px',
                      border: 'none',
                      background: 'none',
                      cursor: 'pointer',
                      fontWeight: 600,
                      fontSize: '13px',
                      whiteSpace: 'nowrap',
                      color: activeTab === key ? '#2563EB' : '#64748B',
                      borderBottom: activeTab === key ? '2px solid #2563EB' : '2px solid transparent',
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div style={{ padding: '22px' }}>
                {activeTab === 'abstract' && (
                  <p className="text-sm text-slate-700 leading-relaxed">{paper.abstract}</p>
                )}

                {activeTab === 'versions' && (
                  <div className="space-y-3">
                    {paper.versions.length === 0 ? (
                      <p className="text-sm text-slate-500">Chưa có tệp PDF phiên bản nào được đính kèm.</p>
                    ) : (
                      paper.versions.map((v) => (
                        <div
                          key={v.id}
                          className="p-3 rounded-lg border border-slate-200 flex items-center justify-between gap-3"
                        >
                          <div>
                            <div className="font-semibold text-sm text-slate-900">
                              Phiên bản v{v.versionNumber} – {v.fileName}
                            </div>
                            <div className="text-xs text-slate-500">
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
                  <div className="space-y-3">
                    {paper.reviews.length === 0 ? (
                      <p className="text-sm text-slate-500">Chưa có phản biện nào cho bài báo này.</p>
                    ) : (
                      paper.reviews.map((rev) => (
                        <div key={rev.assignmentId} className="p-4 rounded-xl border border-slate-200 space-y-2">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="font-semibold text-sm text-slate-900">
                              {rev.reviewerDisplayName}
                            </span>
                            <div className="flex items-center gap-2">
                              {rev.score !== null && rev.score !== undefined && (
                                <span className="badge badge-blue">Điểm: {rev.score}/10</span>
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
                            <p className="text-xs text-amber-900 bg-slate-50 p-2 rounded">
                              <strong>Ghi chú mật gửi Ban tổ chức:</strong> {rev.confidentialCommentsToChair}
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
                      <p className="text-sm text-slate-500">Chưa có quyết định học thuật nào.</p>
                    ) : (
                      paper.decisions.map((d) => (
                        <div key={d.id} className="p-4 rounded-xl border border-slate-200 space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="badge badge-green">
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
            </div>
          </div>

          {/* Right column: AI + Manager Actions */}
          <div className="space-y-5">
            <div className="ai-panel">
              <div className="ai-panel-header">
                <Sparkles size={17} />
                <span>Phân tích Tài liệu Ollama AI</span>
              </div>
              <div style={{ padding: '18px' }} className="space-y-4">
                {paper.aiSummary ? (
                  <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                    <p className="text-sm text-slate-700 leading-relaxed">{paper.aiSummary}</p>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        navigator.clipboard.writeText(paper.aiSummary!)
                        toast.success('Đã sao chép bản tóm tắt AI.')
                      }}
                    >
                      <Copy size={13} />
                      <span>Sao chép</span>
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    Chưa có kết quả tóm tắt AI được lưu cho bài báo này.
                  </p>
                )}

                {aiProgress && (
                  <p className="text-xs font-semibold text-blue-600">{aiProgress}</p>
                )}

                <button
                  type="button"
                  disabled={isAnalyzing || !paper.documentId}
                  onClick={handleRunAiAnalysis}
                  className="btn btn-primary w-full"
                >
                  <Sparkles size={15} />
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
                <form onSubmit={handleAssignReviewer} className="card space-y-3">
                  <div className="card-header" style={{ marginBottom: '6px' }}>
                    <h3 className="card-title">
                      <UserPlus size={16} color="#2563EB" />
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
                      <Gavel size={16} color="#2563EB" />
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
              </>
            )}
          </div>
        </div>
      </div>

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
