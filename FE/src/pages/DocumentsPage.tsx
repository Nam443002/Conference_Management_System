import React, { useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  Download,
  FileText,
  Sparkles,
  Trash2,
  UploadCloud,
} from 'lucide-react'
import { documentsApi, type StoredDocument } from '../api/documentsApi'
import {
  aiApi,
  type AIProcessingJob,
  type AIProcessingJobStatus,
  type DocumentAnalysisResult,
} from '../api/aiApi'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../components/ui/ToastProvider'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { FieldError } from '../components/ui/FieldError'
import { EmptyContentCard } from '../components/EmptyContentCard'
import { getApiErrorMessage } from '../types/apiResponse'
import { BE_LIMITS, validateFile } from '../utils/validation'

interface UploadedItem extends StoredDocument {
  job?: AIProcessingJob
  analysis?: DocumentAnalysisResult
}

const isActiveStatus = (status?: AIProcessingJobStatus): boolean =>
  status === 0 || status === 1 || status === 'Queued' || status === 'Processing'

const isFailedStatus = (status?: AIProcessingJobStatus): boolean =>
  status === 3 || status === 'Failed'

export const DocumentsPage: React.FC = () => {
  const { user } = useAuth()
  const toast = useToast()
  const abortRef = useRef<AbortController | null>(null)

  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [items, setItems] = useState<UploadedItem[]>([])
  const [analyzingIds, setAnalyzingIds] = useState<Record<string, boolean>>({})
  const [deleteTarget, setDeleteTarget] = useState<UploadedItem | null>(null)
  const [deleting, setDeleting] = useState(false)

  const validateSelectedPdf = (file: File | null, required: boolean) =>
    validateFile(file, {
      required,
      label: 'Tài liệu PDF',
      allowedExtensions: ['.pdf'],
      allowedMimeTypes: ['application/pdf'],
      maxBytes: BE_LIMITS.MAX_PDF_BYTES,
    })

  const canDelete = (item: UploadedItem): boolean =>
    user?.role === 'Administrator' ||
    Boolean(user?.roles?.includes('Administrator')) ||
    item.ownerId === user?.id

  useEffect(() => {
    const controller = new AbortController()
    abortRef.current = controller

    const resumePolling = (docId: string, jobId: string) => {
      setAnalyzingIds((prev) => ({ ...prev, [docId]: true }))
      aiApi
        .waitForJob(jobId, {
          signal: controller.signal,
          onProgress: (job) => {
            setItems((prev) =>
              prev.map((x) => (x.id === docId ? { ...x, job } : x)),
            )
          },
        })
        .then((completed) => {
          setItems((prev) =>
            prev.map((x) =>
              x.id === docId
                ? { ...x, job: completed, analysis: completed.result ?? x.analysis }
                : x,
            ),
          )
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            aiApi
              .getJob(jobId, controller.signal)
              .then((latest) => {
                setItems((prev) =>
                  prev.map((x) => (x.id === docId ? { ...x, job: latest } : x)),
                )
              })
              .catch(() => {
                // Bỏ qua lỗi mạng khi trang đóng hoặc backend tạm gián đoạn.
              })
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setAnalyzingIds((prev) => {
              const next = { ...prev }
              delete next[docId]
              return next
            })
          }
        })
    }

    documentsApi
      .list(controller.signal)
      .then(async (docs) => {
        if (controller.signal.aborted) return
        let latestJobs: Record<string, AIProcessingJob> = {}
        try {
          latestJobs = await aiApi.getLatestByDocuments(
            docs.map((d) => d.id),
            controller.signal,
          )
        } catch {
          // Vẫn hiển thị danh sách tài liệu nếu truy vấn trạng thái AI tạm lỗi.
        }
        if (controller.signal.aborted) return

        const enriched = docs.map((doc): UploadedItem => {
          const latestJob = latestJobs[doc.id]
          return {
            ...doc,
            job: latestJob,
            analysis: latestJob?.result ?? undefined,
          }
        })
        setItems(enriched)

        for (const item of enriched) {
          if (item.job && isActiveStatus(item.job.status)) {
            resumePolling(item.id, item.job.id)
          }
        }
      })
      .catch(() => {
        // Bỏ qua nếu request bị hủy hoặc backend chưa sẵn sàng.
      })

    return () => {
      controller.abort()
    }
  }, [])

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    const errMsg = validateSelectedPdf(selectedFile, true)
    setFileError(errMsg)
    if (errMsg || !selectedFile) {
      return
    }
    setUploading(true)
    try {
      const stored = await documentsApi.uploadPdf(selectedFile)
      setItems((prev) => [stored, ...prev])
      setSelectedFile(null)
      setFileError(null)
      toast.success(`Đã tải lên ${stored.originalFileName} thành công.`)
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setUploading(false)
    }
  }

  const handleDownload = async (item: UploadedItem) => {
    try {
      const blob = await documentsApi.downloadPdf(item.id)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = item.originalFileName
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    }
  }

  const handleAnalyze = async (item: UploadedItem) => {
    const signal = abortRef.current?.signal
    setAnalyzingIds((prev) => ({ ...prev, [item.id]: true }))
    try {
      const result = await aiApi.analyzeDocument(item.id, {
        signal,
        onProgress: (job) => {
          setItems((prev) =>
            prev.map((x) => (x.id === item.id ? { ...x, job } : x)),
          )
        },
      })
      setItems((prev) =>
        prev.map((x) => (x.id === item.id ? { ...x, analysis: result } : x)),
      )
      toast.success(`Đã hoàn tất phân tích AI cho ${item.originalFileName}.`)
    } catch (err) {
      if (signal?.aborted) return
      toast.error(getApiErrorMessage(err))
    } finally {
      if (!signal?.aborted) {
        setAnalyzingIds((prev) => {
          const next = { ...prev }
          delete next[item.id]
          return next
        })
      }
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await documentsApi.deletePdf(deleteTarget.id)
      setItems((prev) => prev.filter((x) => x.id !== deleteTarget.id))
      toast.success(`Đã xóa tài liệu ${deleteTarget.originalFileName}.`)
      setDeleteTarget(null)
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setDeleting(false)
    }
  }

  const renderListSection = (title: string, values: string[]) => {
    if (values.length === 0) return null
    return (
      <div>
        <strong>{title}:</strong>
        <ul className="mt-1 space-y-1 text-slate-700" style={{ paddingLeft: '18px' }}>
          {values.map((val, i) => (
            <li key={`${title}-${i}`}>{val}</li>
          ))}
        </ul>
      </div>
    )
  }

  return (
    <div className="page-container">
      <div className="view-header-bar">
        <div>
          <h1 className="view-title-main">Tài liệu PDF &amp; Phân tích AI</h1>
          <p className="view-sub-text">
            Tải lên tài liệu PDF (hỗ trợ OCR cho PDF scan), lưu trữ kết quả và phân tích bất đồng bộ với Ollama AI
          </p>
        </div>
      </div>

      <form onSubmit={handleUpload} noValidate className="card space-y-4">
        <div className="card-header">
          <h2 className="card-title">
            <UploadCloud size={18} className="icon-primary" aria-hidden="true" />
            <span>Tải lên tài liệu PDF</span>
          </h2>
          <span className="activity-row-meta">
            Danh sách tài liệu đồng bộ từ máy chủ và khôi phục tiến trình AI tự động
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label
            className={`btn btn-secondary ${fileError ? 'input-invalid' : ''}`.trim()}
            style={{ cursor: 'pointer' }}
          >
            <FileText size={15} aria-hidden="true" />
            <span>{selectedFile ? selectedFile.name : 'Chọn tệp PDF (.pdf)'}</span>
            <input
              id="doc-pdf-input"
              type="file"
              accept="application/pdf,.pdf"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null
                setSelectedFile(file)
                setFileError(file ? validateSelectedPdf(file, false) : null)
              }}
            />
          </label>

          <button type="submit" disabled={uploading} className="btn btn-primary">
            <UploadCloud size={15} aria-hidden="true" />
            <span>{uploading ? 'Đang tải lên...' : 'Tải lên máy chủ'}</span>
          </button>
        </div>
        <FieldError id="doc-pdf-error" error={fileError} />
      </form>

      {items.length === 0 ? (
        <EmptyContentCard
          title="Chưa có tài liệu PDF nào"
          subtitle="Chọn một tệp PDF (.pdf tối đa 25MB) ở khung trên để tải lên và chạy phân tích AI."
        />
      ) : (
        <div className="space-y-4">
          {items.map((item) => {
            const isAnalyzing = Boolean(analyzingIds[item.id])
            return (
              <div key={item.id} className="card space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div style={{ minWidth: 0 }}>
                    <div className="activity-row-title">{item.originalFileName}</div>
                    <div className="activity-row-meta font-mono-code tabular-nums">
                      ID: {item.id} · {(item.length / 1024).toFixed(1)} KB
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleDownload(item)}
                    >
                      <Download size={14} aria-hidden="true" />
                      <span>Tải PDF</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={isAnalyzing}
                      onClick={() => handleAnalyze(item)}
                    >
                      <Sparkles size={14} aria-hidden="true" />
                      <span>
                        {isAnalyzing
                          ? `Đang phân tích (${item.job?.progress ?? 0}%)...`
                          : 'Phân tích AI'}
                      </span>
                    </button>
                    {canDelete(item) && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm btn-danger-outline"
                        onClick={() => setDeleteTarget(item)}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                        <span>Xóa</span>
                      </button>
                    )}
                  </div>
                </div>

                {item.job && isAnalyzing && (
                  <div className="progress-bar-container">
                    <div className="progress-track">
                      <div className="progress-fill" style={{ width: `${item.job.progress}%` }} />
                    </div>
                    <span className="progress-text">{item.job.message}</span>
                  </div>
                )}

                {item.job && !isAnalyzing && isFailedStatus(item.job.status) && (
                  <div className="ai-error-box" role="alert">
                    <AlertTriangle
                      size={16}
                      aria-hidden="true"
                      style={{ color: 'var(--danger)', flexShrink: 0, marginTop: '2px' }}
                    />
                    <div>
                      <div className="ai-error-title">
                        Phân tích thất bại{item.job.errorCode ? ` (${item.job.errorCode})` : ''}
                      </div>
                      <p className="text-xs text-slate-700 mt-1">{item.job.message}</p>
                    </div>
                  </div>
                )}

                {item.analysis && (
                  <div className="doc-analysis-box space-y-3">
                    <div className="flex flex-wrap gap-2">
                      <span className="badge badge-blue">{item.analysis.documentType}</span>
                      <span className="badge badge-gray">{item.analysis.language}</span>
                      {item.analysis.topics.map((topic) => (
                        <span key={topic} className="badge badge-purple">
                          {topic}
                        </span>
                      ))}
                    </div>
                    <div>
                      <strong>Tóm tắt:</strong>
                      <p className="text-slate-700 mt-1">{item.analysis.summary}</p>
                    </div>
                    {renderListSection('Ý chính', item.analysis.keyPoints)}
                    {renderListSection('Quyết định', item.analysis.decisions)}
                    {renderListSection('Hạng mục hành động', item.analysis.actionItems)}
                    {renderListSection('Rủi ro / Lưu ý', item.analysis.risks)}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      <ConfirmDialog
        isOpen={!!deleteTarget}
        title="Xác nhận xóa tài liệu PDF"
        message={`Xóa vĩnh viễn tệp "${deleteTarget?.originalFileName ?? ''}" khỏi hệ thống lưu trữ?`}
        confirmLabel="Xóa tài liệu"
        variant="danger"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
