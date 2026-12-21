import { axiosClient } from './axiosClient'
import { unwrapApiResponse, type ApiResponse } from '../types/apiResponse'

export interface BackendReportSummaryDto {
  scopeName: string
  totalConferences: number
  totalSubmissions: number
  totalReviewers: number
  acceptanceStats: {
    total: number
    accepted: number
    rejected: number
    pending: number
    acceptedPercent: number
    rejectedPercent: number
    pendingPercent: number
  }
  topicDistribution: {
    topic: string
    count: number
  }[]
  timelineProgress: {
    month: string
    submittedCount: number
    reviewedCount: number
  }[]
  topReviewers: {
    rank: number
    name: string
    email: string
    reviewedCount: number
    averageScore: number
  }[]
}

export const reportsApi = {
  getSummaryReport: async (conferenceId?: string): Promise<BackendReportSummaryDto> => {
    const response = await axiosClient.get<ApiResponse<BackendReportSummaryDto>>(
      '/reports/summary',
      { params: conferenceId ? { conferenceId } : undefined },
    )
    return unwrapApiResponse(response.data)
  },
}
