import axios from 'axios'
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

export type StoredDocumentDto = StoredDocument

export function extractApiError(
  error: unknown,
  fallback: string,
): { message: string; code?: string } {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as Partial<ApiResponse<unknown>> | undefined
    if (data?.message) {
      return {
        message: data.message,
        code: data.errors?.[0],
      }
    }
    if (error.message) {
      return { message: error.message }
    }
  }
  return { message: fallback }
}

export const documentsApi = {
  list: async (signal?: AbortSignal): Promise<StoredDocumentDto[]> => {
    const response = await axiosClient.get<ApiResponse<StoredDocumentDto[]>>('/documents', {
      signal,
    })
    return response.data.data ?? []
  },

  uploadPdf: async (file: File, signal?: AbortSignal): Promise<StoredDocumentDto> => {
    const formData = new FormData()
    formData.append('file', file)

    const response = await axiosClient.post<ApiResponse<StoredDocumentDto>>('/documents', formData, {
      signal,
    })

    const stored = response.data?.data
    if (!stored) {
      throw new Error(response.data?.message || 'Không nhận được thông tin tệp PDF từ máy chủ.')
    }

    return stored
  },

  downloadPdfBlob: async (documentId: string, signal?: AbortSignal): Promise<Blob> => {
    const response = await axiosClient.get<Blob>(`/documents/${encodeURIComponent(documentId)}`, {
      responseType: 'blob',
      signal,
    })

    return response.data
  },

  downloadPdf: async (documentId: string, fallbackFileName: string): Promise<void> => {
    const blob = await documentsApi.downloadPdfBlob(documentId)
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = fallbackFileName
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    URL.revokeObjectURL(url)
  },

  deletePdf: async (documentId: string, signal?: AbortSignal): Promise<void> => {
    await axiosClient.delete(`/documents/${encodeURIComponent(documentId)}`, {
      signal,
    })
  },

  deleteDocument: async (documentId: string, signal?: AbortSignal): Promise<void> => {
    await documentsApi.deletePdf(documentId, signal)
  },
}
