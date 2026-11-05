import { axiosClient } from './axiosClient'
import type { PaperItem } from '../types/paper'
import type { ApiResponse } from '../types/api'
import { mockPapers } from '../mock/conferenceData'

export const papersApi = {
  getAll: async (params?: {
    search?: string
    topic?: string
    status?: string
    reviewer?: string
  }): Promise<PaperItem[]> => {
    try {
      const response = await axiosClient.get<ApiResponse<PaperItem[]> | PaperItem[]>('/papers', { params })
      const resData = response.data
      if (Array.isArray(resData)) {
        return resData
      }
      if (resData && typeof resData === 'object' && 'data' in resData && Array.isArray(resData.data)) {
        return resData.data
      }
      throw new Error('Invalid response structure')
    } catch {
      let filtered = [...mockPapers]
      if (params?.search) {
        const query = params.search.toLowerCase()
        filtered = filtered.filter(
          (p) =>
            p.title.toLowerCase().includes(query) ||
            p.code.toLowerCase().includes(query) ||
            (typeof p.authors === 'string' && p.authors.toLowerCase().includes(query))
        )
      }
      if (params?.status && params.status !== 'Tất cả') {
        filtered = filtered.filter((p) => p.status === params.status)
      }
      if (params?.topic && params.topic !== 'Tất cả') {
        filtered = filtered.filter((p) => p.topics.includes(params.topic!))
      }
      return filtered
    }
  },

  getById: async (id: string): Promise<PaperItem | null> => {
    try {
      const response = await axiosClient.get<ApiResponse<PaperItem> | PaperItem>(`/papers/${id}`)
      const resData = response.data
      if (resData && 'id' in resData && resData.id) return resData as PaperItem
      if (resData && 'data' in resData && resData.data?.id) return resData.data
      throw new Error('Not found')
    } catch {
      const cleanId = id.replace('#', '')
      const found = mockPapers.find((p) => p.id === cleanId || p.code === id || p.id === id)
      return found || mockPapers[0]
    }
  },

  create: async (paper: Partial<PaperItem>): Promise<PaperItem> => {
    try {
      const response = await axiosClient.post<ApiResponse<PaperItem> | PaperItem>('/papers', paper)
      const resData = response.data
      if (resData && 'id' in resData && resData.id) return resData as PaperItem
      if (resData && 'data' in resData && resData.data?.id) return resData.data
      throw new Error('Fallback to mock')
    } catch {
      const newPaper: PaperItem = {
        id: `SUB-${136 + Math.floor(Math.random() * 100)}`,
        code: `#SUB-${136 + Math.floor(Math.random() * 100)}`,
        title: paper.title || 'Bài báo khoa học mới',
        authors: paper.authors || 'Tác giả',
        topics: paper.topics || ['AI/ML'],
        status: 'Mới nộp',
        submissionDate: new Date().toLocaleDateString('vi-VN'),
        aiConfidence: 85,
        ...paper,
      }
      mockPapers.unshift(newPaper)
      return newPaper
    }
  },
}
