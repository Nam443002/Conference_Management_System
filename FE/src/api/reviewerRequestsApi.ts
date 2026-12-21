import { axiosClient } from './axiosClient'
import { unwrapApiResponse, type ApiResponse } from '../types/apiResponse'

export type ReviewerRequestStatusValue = 1 | 2 | 3 | 4

export interface ReviewerRequestDto {
  id: string
  userId: string
  fullName: string
  email: string
  institution: string
  expertise: string
  academicProofFileName?: string | null
  hasAcademicProof?: boolean
  status: ReviewerRequestStatusValue
  reviewedBy?: string | null
  reviewedAt?: string | null
  rejectionReason?: string | null
  createdAt: string
}

export interface CreateReviewerRequestPayload {
  institution: string
  expertise: string
}

export const reviewerRequestsApi = {
  create: async (payload: CreateReviewerRequestPayload): Promise<ReviewerRequestDto> => {
    const response = await axiosClient.post<ApiResponse<ReviewerRequestDto>>(
      '/reviewer-requests',
      payload,
    )
    return unwrapApiResponse(response.data)
  },

  getMyRequests: async (): Promise<ReviewerRequestDto[]> => {
    const response = await axiosClient.get<ApiResponse<ReviewerRequestDto[]>>(
      '/reviewer-requests/my-requests',
    )
    return unwrapApiResponse(response.data)
  },

  getAll: async (status?: ReviewerRequestStatusValue): Promise<ReviewerRequestDto[]> => {
    const response = await axiosClient.get<ApiResponse<ReviewerRequestDto[]>>(
      '/reviewer-requests',
      { params: status ? { status } : undefined },
    )
    return unwrapApiResponse(response.data)
  },

  approve: async (id: string): Promise<void> => {
    const response = await axiosClient.post<ApiResponse<null>>(
      `/reviewer-requests/${id}/approve`,
    )
    if (!response.data.success) {
      throw new Error(response.data.message || 'Không thể phê duyệt yêu cầu.')
    }
  },

  reject: async (id: string, reason: string): Promise<void> => {
    const response = await axiosClient.post<ApiResponse<null>>(
      `/reviewer-requests/${id}/reject`,
      { reason },
    )
    if (!response.data.success) {
      throw new Error(response.data.message || 'Không thể từ chối yêu cầu.')
    }
  },
}
