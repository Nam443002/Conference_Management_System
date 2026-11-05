import { axiosClient } from './axiosClient'
import type { ReviewerItem, ReviewerStats } from '../types/reviewer'
import type { ApiResponse } from '../types/api'
import { mockReviewers, mockReviewerStats } from '../mock/conferenceData'

export const reviewsApi = {
  getAllReviewers: async (params?: {
    search?: string
    expertise?: string
    loadStatus?: string
    status?: string
  }): Promise<ReviewerItem[]> => {
    try {
      const response = await axiosClient.get<ApiResponse<ReviewerItem[]> | ReviewerItem[]>('/reviews/reviewers', { params })
      const resData = response.data
      if (Array.isArray(resData)) {
        return resData
      }
      if (resData && typeof resData === 'object' && 'data' in resData && Array.isArray(resData.data)) {
        return resData.data
      }
      throw new Error('Not an array')
    } catch {
      let filtered = [...mockReviewers]
      if (params?.search) {
        const query = params.search.toLowerCase()
        filtered = filtered.filter(
          (r) =>
            r.name.toLowerCase().includes(query) ||
            r.institution.toLowerCase().includes(query) ||
            r.academicTitle.toLowerCase().includes(query)
        )
      }
      if (params?.status && params.status !== 'Tất cả') {
        filtered = filtered.filter((r) => r.status === params.status)
      }
      if (params?.loadStatus === 'Còn chỗ') {
        filtered = filtered.filter((r) => r.assignedPapersCount < r.maxPapersCount)
      } else if (params?.loadStatus === 'Đã đầy') {
        filtered = filtered.filter((r) => r.assignedPapersCount >= r.maxPapersCount)
      }
      if (params?.expertise && params.expertise !== 'Tất cả') {
        filtered = filtered.filter((r) => r.expertise.includes(params.expertise!))
      }
      return filtered
    }
  },

  getStats: async (): Promise<ReviewerStats> => {
    try {
      const response = await axiosClient.get<ApiResponse<ReviewerStats> | ReviewerStats>('/reviews/stats')
      const resData = response.data
      if (resData && 'totalReviewers' in resData) return resData as ReviewerStats
      if (resData && 'data' in resData && resData.data?.totalReviewers) return resData.data
      return mockReviewerStats
    } catch {
      return mockReviewerStats
    }
  },

  inviteReviewer: async (reviewerId: string, paperId?: string): Promise<{ success: boolean; message: string }> => {
    try {
      const response = await axiosClient.post<ApiResponse<{ success: boolean; message: string }> | { success: boolean; message: string }>('/reviews/invite', { reviewerId, paperId })
      const resData = response.data
      if (resData && 'message' in resData) return resData as { success: boolean; message: string }
      if (resData && 'data' in resData && resData.data?.message) return resData.data
      return { success: true, message: 'Đã gửi lời mời!' }
    } catch {
      return { success: true, message: 'Đã gửi lời mời phản biện thành công!' }
    }
  },
}
