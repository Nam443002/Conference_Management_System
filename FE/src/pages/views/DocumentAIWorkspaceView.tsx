import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  FileText,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react'
import { aiApi, type AIProcessingJobDto } from '../../api/aiApi'
import {
  documentsApi,
  extractApiError,
  type StoredDocumentDto,
} from '../../api/documentsApi'
import { useAuth } from '../../contexts/AuthContext'

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function formatDate(iso: string): string {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString('vi-VN')
}

export const DocumentAIWorkspaceView: React.FC = () => {
  const { user } = useAuth()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [documents, setDocuments] = useState<StoredDocumentDto[]>([])
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null)
  const [job, setJob] = useState<AIProcessingJobDto | null>(null)
  const [loadingDocs, setLoadingDocs] = useState(false)
  const [loadingJob, setLoadingJob] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [startingJob, setStartingJob] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const selectedDoc = documents.find((doc) => doc.id === selectedDocId) ?? null
  const activeJob =
    selectedDocId && job?.documentId === selectedDocId ? job : null

  const loadDocuments = useCallback(async () => {
    setLoadingDocs(true)
    setError(null)
    try {
      const list = await documentsApi.list()
      setDocuments(list)
      setSelectedDocId((current) =>
        current && list.some((doc) => doc.id === current)
          ? current
          : (list[0]?.id ?? null),
      )
    } catch (err) {
      setError(extractApiError(err, 'Không tải được danh sách tài liệu PDF.').message)
    } finally {
      setLoadingDocs(false)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    documentsApi
      .list()
      .then((list) => {
        if (cancelled) return
        setDocuments(list)
        setSelectedDocId((current) =>
          current && list.some((doc) => doc.id === current)
            ? current
            : (list[0]?.id ?? null),
        )
      })
      .catch((err) => {
        if (!cancelled) {
          setError(extractApiError(err, 'Không tải được danh sách tài liệu PDF.').message)
        }
      })

    return () => {
      cancelled = true
    }
  }, [])

  // Tải kết quả AI mới nhất đã lưu trong PostgreSQL khi chọn tài liệu.
  useEffect(() => {
    if (!selectedDocId) return

    let cancelled = false
    aiApi
      .getLatestByDocument(selectedDocId)
      .then((latest) => {
        if (!cancelled) {
          setJob(latest)
          setLoadingJob(false)
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(extractApiError(err, 'Không tải được trạng thái phân tích AI.').message)
          setLoadingJob(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [selectedDocId])

  // Polling tiến độ mỗi 2 giây khi job đang Queued hoặc Processing.
  const activeJobId =
    activeJob && (activeJob.status === 'Queued' || activeJob.status === 'Processing')
      ? activeJob.id
      : null

  useEffect(() => {
    if (!activeJobId) return

    let cancelled = false
    const timer = window.setInterval(() => {
      aiApi
        .getJob(activeJobId)
        .then((updated) => {
          if (!cancelled) {
            setJob(updated)
          }
        })
        .catch(() => {
          // Bỏ qua lỗi mạng tạm thời; lần polling tiếp theo sẽ thử lại.
        })
    }, 2000)

    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [activeJobId])

  const handleUploadChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setUploading(true)
    setError(null)
    try {
      const stored = await documentsApi.uploadPdf(file)
      setDocuments((prev) => [stored, ...prev.filter((d) => d.id !== stored.id)])
      setSelectedDocId(stored.id)
    } catch (err) {
      setError(extractApiError(err, 'Tải tệp PDF lên thất bại.').message)
    } finally {
      setUploading(false)
    }
  }

  const handleDelete = async (doc: StoredDocumentDto) => {
    setError(null)
    try {
      await documentsApi.deleteDocument(doc.id)
      setDocuments((prev) => {
        const next = prev.filter((item) => item.id !== doc.id)
        if (selectedDocId === doc.id) {
          setSelectedDocId(next[0]?.id ?? null)
        }
        return next
      })
    } catch (err) {
      setError(extractApiError(err, 'Không thể xóa tài liệu này.').message)
    }
  }

  const handleDownload = async (doc: StoredDocumentDto) => {
    setError(null)
    try {
      await documentsApi.downloadPdf(doc.id, doc.originalFileName)
    } catch (err) {
      setError(extractApiError(err, 'Không thể tải tệp PDF.').message)
    }
  }

  const handleAnalyze = async () => {
    if (!selectedDoc) return
    setStartingJob(true)
    setError(null)
    try {
      const created = await aiApi.createJob(selectedDoc.id)
      setJob(created)
    } catch (err) {
      setError(extractApiError(err, 'Không thể khởi chạy phân tích AI.').message)
    } finally {
      setStartingJob(false)
    }
  }

  const handleCopySummary = () => {
    if (!activeJob?.result?.summary) return
    void navigator.clipboard.writeText(activeJob.result.summary)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2000)
  }

  const canDeleteDocument = (doc: StoredDocumentDto) =>
    user?.role === 'Admin' || doc.ownerId === user?.id

  const isRunning = activeJob?.status === 'Queued' || activeJob?.status === 'Processing'

  const renderListSection = (title: string, items: string[]) => {
    if (!items || items.length === 0) return null
    return (
      <div className="space-y-1.5">
        <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide">
          {title}
        </h4>
        <ul className="list-disc pl-5 space-y-1 text-xs text-slate-700 leading-relaxed">
          {items.map((item, index) => (
            <li key={`${title}-${index}`}>{item}</li>
          ))}
        </ul>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="view-header-bar">
        <div>
          <h1 className="view-title-main">Phân tích Tài liệu PDF bằng AI</h1>
          <p className="view-sub-text">
            Tải tệp PDF (hỗ trợ cả PDF scan qua OCR), lưu kết quả vào PostgreSQL và chạy phân tích AI bất đồng bộ.
          </p>
        </div>
        <div className="view-header-actions">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            onChange={handleUploadChange}
          />
          <button
            type="button"
            className="btn-secondary-craft"
            onClick={() => void loadDocuments()}
            disabled={loadingDocs}
          >
            <RefreshCw size={14} />
            <span>Làm mới</span>
          </button>
          <button
            type="button"
            className="btn-primary-craft"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
          >
            <Upload size={14} />
            <span>{uploading ? 'Đang tải lên...' : 'Tải lên PDF'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div
          className="craft-surface p-3.5 border border-red-200 bg-red-50 text-red-800 text-xs flex items-center gap-2"
          role="alert"
        >
          <AlertTriangle size={15} />
          <span>{error}</span>
        </div>
      )}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(280px, 1fr) minmax(0, 1.45fr)',
          gap: '20px',
          alignItems: 'start',
        }}
      >
        {/* Left: Document List */}
        <div className="craft-surface p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <h2 className="text-sm font-bold text-slate-900">
              Danh sách tài liệu ({documents.length})
            </h2>
          </div>

          {loadingDocs && documents.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              Đang tải danh sách tài liệu...
            </p>
          ) : documents.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              Chưa có tài liệu PDF nào. Hãy bấm &ldquo;Tải lên PDF&rdquo; để bắt đầu.
            </p>
          ) : (
            <div className="space-y-2">
              {documents.map((doc) => {
                const isSelected = doc.id === selectedDocId
                return (
                  <div
                    key={doc.id}
                    onClick={() => {
                      if (doc.id !== selectedDocId) {
                        setLoadingJob(true)
                        setSelectedDocId(doc.id)
                      }
                    }}
                    style={{
                      border: `1px solid ${isSelected ? '#2563eb' : '#e2e8f0'}`,
                      backgroundColor: isSelected ? '#eff6ff' : '#ffffff',
                      borderRadius: '10px',
                      padding: '12px',
                      cursor: 'pointer',
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <FileText size={16} className="text-red-500 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 truncate">
                            {doc.originalFileName}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {formatBytes(doc.length)} • {formatDate(doc.createdAtUtc)}
                          </div>
                        </div>
                      </div>
                      <div
                        className="flex items-center gap-1 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          className="btn-secondary-craft"
                          style={{ padding: '4px 6px' }}
                          title="Tải xuống PDF"
                          onClick={() => void handleDownload(doc)}
                        >
                          <Download size={13} />
                        </button>
                        {canDeleteDocument(doc) && (
                          <button
                            type="button"
                            className="btn-secondary-craft"
                            style={{ padding: '4px 6px', color: '#dc2626' }}
                            title="Xóa tài liệu"
                            onClick={() => void handleDelete(doc)}
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Right: Selected Document & AI Analysis Result */}
        <div className="craft-surface p-5 space-y-4">
          {!selectedDoc ? (
            <div className="py-12 text-center text-xs text-slate-500">
              Chọn một tài liệu PDF bên trái để xem hoặc chạy phân tích AI.
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-slate-900 truncate">
                    {selectedDoc.originalFileName}
                  </h2>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Mã tài liệu: <code>{selectedDoc.id}</code>
                  </p>
                </div>
                <button
                  type="button"
                  className="btn-primary-craft shrink-0"
                  onClick={() => void handleAnalyze()}
                  disabled={startingJob || isRunning}
                >
                  <Sparkles size={14} />
                  <span>
                    {startingJob
                      ? 'Đang gửi...'
                      : isRunning
                        ? 'Đang phân tích...'
                        : 'Phân tích AI'}
                  </span>
                </button>
              </div>

              {loadingJob ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  Đang kiểm tra kết quả phân tích đã lưu...
                </p>
              ) : !activeJob ? (
                <p className="text-xs text-slate-500 py-8 text-center">
                  Tài liệu này chưa có kết quả phân tích AI. Nhấn &ldquo;Phân tích AI&rdquo; để bắt đầu.
                </p>
              ) : (
                <div className="space-y-4">
                  {/* Status & Progress */}
                  <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800">
                        Trạng thái: {activeJob.status}
                      </span>
                      <span className="text-slate-600 tabular-nums">
                        {activeJob.progress}%
                      </span>
                    </div>
                    <div className="progress-track" style={{ height: '6px' }}>
                      <div
                        className="progress-fill"
                        style={{
                          width: `${activeJob.progress}%`,
                          backgroundColor:
                            activeJob.status === 'Failed'
                              ? '#dc2626'
                              : activeJob.status === 'Completed'
                                ? '#059669'
                                : '#2563eb',
                        }}
                      />
                    </div>
                    <p className="text-xs text-slate-600">{activeJob.message}</p>
                    {activeJob.errorCode && (
                      <p className="text-[11px] font-semibold text-red-700">
                        Mã lỗi: {activeJob.errorCode}
                      </p>
                    )}
                  </div>

                  {/* Completed Analysis Result */}
                  {activeJob.status === 'Completed' && activeJob.result && (
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap gap-2">
                          <span className="badge badge-blue">
                            Loại: {activeJob.result.documentType}
                          </span>
                          <span className="badge badge-green">
                            Ngôn ngữ: {activeJob.result.language}
                          </span>
                        </div>
                        <button
                          type="button"
                          className="btn-secondary-craft"
                          style={{ padding: '4px 10px', fontSize: '12px' }}
                          onClick={handleCopySummary}
                        >
                          {copied ? <Check size={13} /> : <Copy size={13} />}
                          <span>{copied ? 'Đã sao chép' : 'Sao chép tóm tắt'}</span>
                        </button>
                      </div>

                      <div className="space-y-1.5">
                        <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                          Tóm tắt
                        </h4>
                        <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                          {activeJob.result.summary}
                        </p>
                      </div>

                      {activeJob.result.topics.length > 0 && (
                        <div className="space-y-1.5">
                          <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                            Chủ đề chính
                          </h4>
                          <div className="flex flex-wrap gap-1.5">
                            {activeJob.result.topics.map((topic, idx) => (
                              <span key={`${topic}-${idx}`} className="badge badge-gray">
                                {topic}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {renderListSection('Điểm chính', activeJob.result.keyPoints)}
                      {renderListSection('Quyết định', activeJob.result.decisions)}
                      {renderListSection('Hạng mục công việc', activeJob.result.actionItems)}
                      {renderListSection('Rủi ro', activeJob.result.risks)}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
