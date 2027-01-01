import React, { useEffect, useState } from 'react'
import axios from 'axios'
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
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../components/ui/ToastProvider'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { getApiErrorMessage } from '../types/apiResponse'

interface UploadedItem extends StoredDocument {
  job?: AIProcessingJob
  analysis?: DocumentAnalysisResult
}

type PersistedUploadedItem = Omit<UploadedItem, 'job'>

function getDocumentsStorageKey(userId?: string): string {
  return `conference_ai_documents_${userId ?? 'anonymous'}`
}

function loadStoredDocuments(storageKey: string): UploadedItem[] {
  try {
    const raw = localStorage.getItem(storageKey)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (entry): entry is PersistedUploadedItem =>
        entry !== null &&
        typeof entry === 'object' &&
        typeof (entry as PersistedUploadedItem).id === 'string' &&
        typeof (entry as PersistedUploadedItem).originalFileName === 'string',
    )
  } catch {
    return []
  }
}

function saveStoredDocuments(storageKey: string, items: UploadedItem[]): void {
  try {
    const persisted: PersistedUploadedItem[] = items.map((item) => ({
      id: item.id,
      originalFileName: item.originalFileName,
      contentType: item.contentType,
      length: item.length,
      ownerId: item.ownerId,
      createdAtUtc: item.createdAtUtc,
      analysis: item.analysis,
    }))
    localStorage.setItem(storageKey, JSON.stringify(persisted))
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

function isNotFoundError(err: unknown): boolean {
  if (axios.isAxiosError(err)) {
    return err.response?.status === 404
  }
  if (err instanceof Error && err.cause && axios.isAxiosError(err.cause)) {
    return err.cause.response?.status === 404
  }
  return false
}

export const DocumentsPage: React.FC = () => {
  const { user } = useAuth()
  const storageKey = getDocumentsStorageKey(user?.id)
  return <DocumentsWorkspace key={storageKey} storageKey={storageKey} />
}

const DocumentsWorkspace: React.FC<{ storageKey: string }> = ({ storageKey }) => {
  const toast = useToast()

  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [items, setItems] = useState<UploadedItem[]>(() => loadStoredDocuments(storageKey))
  const [analyzingId, setAnalyzingId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<UploadedItem | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    saveStoredDocuments(storageKey, items)
  }, [storageKey, items])

  useEffect(() => {
    let cancelled = false
    documentsApi
      .list()
      .then(async (docs) => {
        if (cancelled) return
        const enriched = await Promise.all(
          docs.map(async (doc): Promise<UploadedItem> => {
            try {
              const latestJob = await aiApi.getLatestByDocument(doc.id)
              return {
                ...doc,
                job: latestJob ?? undefined,
                analysis: latestJob?.result ?? undefined,
              }
            } catch {
              return doc
            }
          }),
        )
        if (!cancelled) {
          setItems(enriched)
        }
      })
      .catch(() => {
        // Bỏ qua nếu chưa có dữ liệu hoặc backend chưa sẵn sàng.
      })

    return () => {
      cancelled = true
    }
  }, [])

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedFile) {
      toast.warning('Vui lòng chọn một tệp PDF trước khi tải lên.')
      return
    }
    setUploading(true)
    try {
      const stored = await documentsApi.uploadPdf(selectedFile)
      setItems((prev) => [stored, ...prev])
      setSelectedFile(null)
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
      if (isNotFoundError(err)) {
        setItems((prev) => prev.filter((x) => x.id !== item.id))
        toast.error(
          `Tài liệu "${item.originalFileName}" không còn tồn tại trên máy chủ và đã được gỡ khỏi danh sách.`,
        )
      } else {
        toast.error(getApiErrorMessage(err))
      }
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
      if (isNotFoundError(err)) {
        setItems((prev) => prev.filter((x) => x.id !== item.id))
        toast.error(
          `Tài liệu "${item.originalFileName}" không còn tồn tại trên máy chủ và đã được gỡ khỏi danh sách.`,
        )
      } else {
        toast.error(getApiErrorMessage(err))
      }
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

      <form onSubmit={handleUpload} className="card space-y-4">
        <div className="card-header">
          <h2 className="card-title">
            <UploadCloud size={18} color="#2563EB" />
            <span>Tải lên tài liệu PDF</span>
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="btn btn-secondary" style={{ cursor: 'pointer' }}>
            <FileText size={15} />
            <span>{selectedFile ? selectedFile.name : 'Chọn tệp PDF (.pdf)'}</span>
            <input
              type="file"
              accept="application/pdf,.pdf"
              hidden
              onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
            />
          </label>

          <button type="submit" disabled={uploading || !selectedFile} className="btn btn-primary">
            <UploadCloud size={15} />
            <span>{uploading ? 'Đang tải lên...' : 'Tải lên máy chủ'}</span>
          </button>
        </div>
      </form>

      {items.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '48px', color: '#64748b' }}>
          Chưa có tài liệu PDF nào được tải lên. Danh sách tài liệu sẽ được ghi nhớ trên trình duyệt này theo từng tài khoản.
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <div key={item.id} className="card space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-slate-900">{item.originalFileName}</div>
                  <div className="text-xs text-slate-500 font-mono-code">
                    ID: {item.id} · {(item.length / 1024).toFixed(1)} KB
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleDownload(item)}
                  >
                    <Download size={14} />
                    <span>Tải PDF</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={analyzingId === item.id}
                    onClick={() => handleAnalyze(item)}
                  >
                    <Sparkles size={14} />
                    <span>
                      {analyzingId === item.id
                        ? `Đang phân tích (${item.job?.progress ?? 0}%)...`
                        : 'Phân tích AI'}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ color: '#DC2626' }}
                    onClick={() => setDeleteTarget(item)}
                  >
                    <Trash2 size={14} />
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
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-sm">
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
