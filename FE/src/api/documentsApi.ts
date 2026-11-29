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
    const response = await axiosClient.get<Blob>(`/documents/${encodeURIComponent(documentId)}`, {
      responseType: 'blob',
      signal,
    })

    return response.data
  },

  deletePdf: async (documentId: string, signal?: AbortSignal): Promise<void> => {
    await axiosClient.delete(`/documents/${encodeURIComponent(documentId)}`, {
      signal,
    })
  },
}
