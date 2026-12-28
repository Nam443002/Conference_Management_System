import { axiosClient } from './axiosClient'
import type { ApiResponse } from '../types/apiResponse'

export interface StoredDocument {
  id: string
  originalFileName: string
  contentType: string
  length: number
  ownerId: string
  createdAtUtc: string
}

export const documentsApi = {
  list: async (signal?: AbortSignal): Promise<StoredDocument[]> => {
    const response = await axiosClient.get<ApiResponse<StoredDocument[]>>('/documents', {
      signal,
    })

    return response.data?.data ?? []
  },

  uploadPdf: async (file: File, signal?: AbortSignal): Promise<StoredDocument> => {
    const formData = new FormData()
    formData.append('file', file)

    const response = await axiosClient.post<ApiResponse<StoredDocument>>('/documents', formData, {
      signal,
    })

    const stored = response.data?.data
    if (!stored) {
      throw new Error(response.data?.message || 'Không nhận được thông tin tệp PDF từ máy chủ.')
    }

    return stored
  },

  downloadPdf: async (documentId: string, signal?: AbortSignal): Promise<Blob> => {
    const cleanId = documentId.replace(/-/g, '').trim()
    try {
      const response = await axiosClient.get<Blob>(`/documents/${encodeURIComponent(cleanId)}`, {
        responseType: 'blob',
        signal,
      })
      return response.data
    } catch (error) {
      if (error !== null && typeof error === 'object' && 'response' in error) {
        const res = (error as { response?: { data?: unknown } }).response
        if (res?.data instanceof Blob && res.data.type.includes('json')) {
          try {
            const text = await res.data.text()
            const parsed = JSON.parse(text) as { message?: string }
            if (parsed.message) {
              throw new Error(parsed.message, { cause: error })
            }
          } catch (inner) {
            if (inner instanceof Error && inner.message && !inner.message.includes('JSON')) {
              throw inner
            }
          }
        }
      }
      throw error
    }
  },

  deletePdf: async (documentId: string, signal?: AbortSignal): Promise<void> => {
    const cleanId = documentId.replace(/-/g, '').trim()
    await axiosClient.delete(`/documents/${encodeURIComponent(cleanId)}`, {
      signal,
    })
  },
}
