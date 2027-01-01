import axios from 'axios'
import { axiosClient } from './axiosClient'
import type { ApiResponse } from '../types/apiResponse'

export type AIProcessingJobStatus = 0 | 1 | 2 | 3 | 'Queued' | 'Processing' | 'Completed' | 'Failed'

export interface DocumentAnalysisResult {
  documentType: string
  language: string
  summary: string
  topics: string[]
  keyPoints: string[]
  decisions: string[]
  actionItems: string[]
  risks: string[]
}

export interface AIProcessingJob {
  id: string
  documentId: string
  ownerId: string
  status: AIProcessingJobStatus
  progress: number
  message: string
  result: DocumentAnalysisResult | null
  errorCode: string | null
  createdAtUtc: string
  updatedAtUtc: string
}

export interface AnalyzeDocumentOptions {
  pollIntervalMs?: number
  timeoutMs?: number
  signal?: AbortSignal
  onProgress?: (job: AIProcessingJob) => void
}

const DOCUMENT_ID_PATTERN = /^[a-f0-9]{32}$/i

export function normalizeDocumentId(documentId: string): string {
  return documentId.replace(/-/g, '').trim()
}

const isCompletedStatus = (status: AIProcessingJobStatus): boolean =>
  status === 2 || status === 'Completed'

const isFailedStatus = (status: AIProcessingJobStatus): boolean =>
  status === 3 || status === 'Failed'

const delay = (ms: number, signal?: AbortSignal): Promise<void> =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Thao tác đã bị hủy.', 'AbortError'))
      return
    }

    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)

    const onAbort = () => {
      window.clearTimeout(timer)
      reject(new DOMException('Thao tác đã bị hủy.', 'AbortError'))
    }

    signal?.addEventListener('abort', onAbort, { once: true })
  })

export const aiApi = {
  createJob: async (documentId: string, signal?: AbortSignal): Promise<AIProcessingJob> => {
    const cleanId = normalizeDocumentId(documentId)
    const response = await axiosClient.post<ApiResponse<AIProcessingJob>>(
      '/ai/jobs',
      { documentId: cleanId },
      { signal },
    )

    const job = response.data?.data
    if (!job) {
      throw new Error(response.data?.message || 'Không thể khởi tạo hàng đợi phân tích AI.')
    }

    return job
  },

  getJob: async (jobId: string, signal?: AbortSignal): Promise<AIProcessingJob> => {
    const response = await axiosClient.get<ApiResponse<AIProcessingJob>>(
      `/ai/jobs/${encodeURIComponent(jobId)}`,
      { signal },
    )

    const job = response.data?.data
    if (!job) {
      throw new Error(response.data?.message || 'Không tìm thấy trạng thái tác vụ AI.')
    }

    return job
  },

  getLatestByDocument: async (
    documentId: string,
    signal?: AbortSignal,
  ): Promise<AIProcessingJob | null> => {
    const cleanId = normalizeDocumentId(documentId)
    try {
      const response = await axiosClient.get<ApiResponse<AIProcessingJob>>(
        `/ai/jobs/document/${encodeURIComponent(cleanId)}`,
        { signal },
      )
      return response.data?.data ?? null
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 404) {
        return null
      }
      throw error
    }
  },

  getLatestByDocuments: async (
    documentIds: string[],
    signal?: AbortSignal,
  ): Promise<Record<string, AIProcessingJob>> => {
    const cleanIds = documentIds
      .map(normalizeDocumentId)
      .filter((id) => id.length > 0)

    if (cleanIds.length === 0) {
      return {}
    }

    const response = await axiosClient.post<ApiResponse<Record<string, AIProcessingJob>>>(
      '/ai/jobs/latest',
      { documentIds: cleanIds },
      { signal },
    )
    return response.data?.data ?? {}
  },

  waitForJob: async (jobId: string, options?: AnalyzeDocumentOptions): Promise<AIProcessingJob> => {
    const pollIntervalMs = options?.pollIntervalMs ?? 1500
    const timeoutMs = options?.timeoutMs ?? 180_000
    const deadline = Date.now() + timeoutMs

    while (true) {
      const job = await aiApi.getJob(jobId, options?.signal)
      options?.onProgress?.(job)

      if (isCompletedStatus(job.status)) {
        return job
      }

      if (isFailedStatus(job.status)) {
        throw new Error(job.message || 'Phân tích tài liệu bằng AI thất bại.')
      }

      if (Date.now() >= deadline) {
        throw new Error('Quá thời gian chờ kết quả phân tích từ Ollama.')
      }

      await delay(pollIntervalMs, options?.signal)
    }
  },

  analyzeDocument: async (
    documentId: string,
    options?: AnalyzeDocumentOptions,
  ): Promise<DocumentAnalysisResult> => {
    const queuedJob = await aiApi.createJob(documentId, options?.signal)
    options?.onProgress?.(queuedJob)

    if (isCompletedStatus(queuedJob.status) && queuedJob.result) {
      return queuedJob.result
    }

    const completedJob = await aiApi.waitForJob(queuedJob.id, options)
    if (!completedJob.result) {
      throw new Error('AI job hoàn tất nhưng không có dữ liệu kết quả.')
    }

    return completedJob.result
  },

  summarizePaper: async (documentId: string): Promise<{ summary: string }> => {
    const cleanId = normalizeDocumentId(documentId)
    if (!DOCUMENT_ID_PATTERN.test(cleanId)) {
      throw new Error('Bài báo chưa có tệp PDF hợp lệ để phân tích bằng Ollama AI.')
    }
    const result = await aiApi.analyzeDocument(cleanId)
    return { summary: result.summary }
  },

  classifyTopics: async (documentId: string): Promise<{ topic: string; confidence: number }[]> => {
    const cleanId = normalizeDocumentId(documentId)
    if (!DOCUMENT_ID_PATTERN.test(cleanId)) {
      throw new Error('Bài báo chưa có tệp PDF hợp lệ để phân loại bằng Ollama AI.')
    }
    const result = await aiApi.analyzeDocument(cleanId)
    return result.topics.map((topic, index) => ({
      topic,
      confidence: Math.max(20, 90 - index * 15),
    }))
  },
}
