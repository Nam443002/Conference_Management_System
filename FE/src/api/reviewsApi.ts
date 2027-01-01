import { axiosClient } from './axiosClient'
import { unwrapApiResponse, type ApiResponse } from '../types/apiResponse'
import type { DecisionTypeCode, ReviewAssignmentStatusCode } from './papersApi'

export interface ReviewerCandidateDto {
  userId: string
  fullName: string
  email: string
  organization: string
  academicTitle?: string | null
  researchFields?: string | null
  activeAssignmentsCount: number
  completedReviewsCount: number
  averageScoreGiven?: number | null
  hasConflictOfInterest?: boolean
  conflictReason?: string | null
}

export interface ReviewDetailDto {
  id: string
  score: number
  evaluationSummary: string
  strengths?: string | null
  weaknesses?: string | null
  detailedComments?: string | null
  confidentialCommentsToChair?: string | null
  recommendation: DecisionTypeCode
  createdAt: string
}

export interface ReviewAssignmentDto {
  id: string
  paperId: string
  paperCode: string
  paperTitle: string
  paperAbstract: string
  conferenceAcronym: string
  reviewerId: string
  reviewerName: string
  reviewerEmail: string
  status: ReviewAssignmentStatusCode
  assignedDate: string
  dueDate: string
  invitationNote?: string | null
  responseDate?: string | null
  responseReason?: string | null
  review?: ReviewDetailDto | null
}

export const reviewsApi = {
  getReviewerCandidates: async (paperId?: string): Promise<ReviewerCandidateDto[]> => {
    const response = await axiosClient.get<ApiResponse<ReviewerCandidateDto[]>>(
      '/reviews/reviewers',
      { params: paperId ? { paperId } : undefined },
    )
    return unwrapApiResponse(response.data)
  },

  getAssignments: async (params?: {
    paperId?: string
    mineOnly?: boolean
  }): Promise<ReviewAssignmentDto[]> => {
    const response = await axiosClient.get<ApiResponse<ReviewAssignmentDto[]>>(
      '/reviews/assignments',
      { params },
    )
    return unwrapApiResponse(response.data)
  },

  assignReviewer: async (payload: {
    paperId: string
    reviewerId: string
    dueDate: string
    invitationNote?: string
    confirmOrganizationConflict?: boolean
  }): Promise<ReviewAssignmentDto> => {
    const response = await axiosClient.post<ApiResponse<ReviewAssignmentDto>>(
      '/reviews/assignments',
      payload,
    )
    return unwrapApiResponse(response.data)
  },

  acceptAssignment: async (assignmentId: string): Promise<ReviewAssignmentDto> => {
    const response = await axiosClient.post<ApiResponse<ReviewAssignmentDto>>(
      `/reviews/assignments/${assignmentId}/accept`,
    )
    return unwrapApiResponse(response.data)
  },

  declineAssignment: async (
    assignmentId: string,
    reason?: string,
  ): Promise<ReviewAssignmentDto> => {
    const response = await axiosClient.post<ApiResponse<ReviewAssignmentDto>>(
      `/reviews/assignments/${assignmentId}/decline`,
      { reason },
    )
    return unwrapApiResponse(response.data)
  },

  submitReview: async (
    assignmentId: string,
    payload: {
      score: number
      evaluationSummary: string
      recommendation: DecisionTypeCode
      strengths?: string
      weaknesses?: string
      detailedComments?: string
      confidentialCommentsToChair?: string
    },
  ): Promise<ReviewAssignmentDto> => {
    const response = await axiosClient.post<ApiResponse<ReviewAssignmentDto>>(
      `/reviews/assignments/${assignmentId}/submit`,
      payload,
    )
    return unwrapApiResponse(response.data)
  },
}
