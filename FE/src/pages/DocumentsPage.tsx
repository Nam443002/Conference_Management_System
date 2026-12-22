import React, { useState } from 'react'
import {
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
  type DocumentAnalysisResult,
} from '../api/aiApi'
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

export const DocumentsPage: React.FC = () => {
  const toast = useToast()

  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [items, setItems] = useState<UploadedItem[]>([])
  const [analyzingId, setAnalyzingId] = useState<string | null>(null)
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
    setAnalyzingId(item.id)
    try {
      const result = await aiApi.analyzeDocument(item.id, {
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
      toast.error(getApiErrorMessage(err))
    } finally {
      setAnalyzingId(null)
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

  return (
    <div className="page-container">
      <div className="view-header-bar">
        <div>
          <h1 className="view-title-main">Tài liệu PDF &amp; Phân tích AI Local</h1>
          <p className="view-sub-text">
            Tải lên tài liệu PDF cá nhân, trích xuất văn bản bằng PdfPig và phân tích cục bộ với Ollama AI
          </p>
        </div>
      </div>

      <form onSubmit={handleUpload} noValidate className="card space-y-4">
        <div className="card-header">
          <h2 className="card-title">
            <UploadCloud size={18} className="icon-primary" aria-hidden="true" />
            <span>Tải lên tài liệu PDF</span>
          </h2>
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
          title="Chưa có tài liệu PDF nào trong phiên làm việc"
          subtitle="Chọn một tệp PDF (.pdf tối đa 25MB) ở khung trên để tải lên và chạy phân tích AI cục bộ."
        />
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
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
                    disabled={analyzingId === item.id}
                    onClick={() => handleAnalyze(item)}
                  >
                    <Sparkles size={14} aria-hidden="true" />
                    <span>
                      {analyzingId === item.id
                        ? `Đang phân tích (${item.job?.progress ?? 0}%)...`
                        : 'Phân tích AI'}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm btn-danger-outline"
                    onClick={() => setDeleteTarget(item)}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                    <span>Xóa</span>
                  </button>
                </div>
              </div>

              {item.job && analyzingId === item.id && (
                <div className="progress-bar-container">
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${item.job.progress}%` }} />
                  </div>
                  <span className="progress-text">{item.job.message}</span>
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
                  {item.analysis.keyPoints.length > 0 && (
                    <div>
                      <strong>Ý chính:</strong>
                      <ul className="mt-1 space-y-1 text-slate-700" style={{ paddingLeft: '18px' }}>
                        {item.analysis.keyPoints.map((kp, i) => (
                          <li key={i}>{kp}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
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
