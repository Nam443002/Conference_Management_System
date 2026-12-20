import { axiosClient } from './axiosClient'
import { unwrapApiResponse, type ApiResponse } from '../types/apiResponse'

export type PaperStatusCode = 1 | 2 | 3 | 4 | 5 | 6
export type DecisionTypeCode = 1 | 2 | 3 | 4
export type ReviewAssignmentStatusCode = 1 | 2 | 3 | 4

export interface BackendPaperAuthorDto {
  id: string
  fullName: string
  email: string
  organization: string
  country: string
  isCorresponding: boolean
  displayOrder: number
}

export interface BackendPaperVersionDto {
  id: string
  versionNumber: number
  documentId: string
  fileName: string
  fileSize: number
  submissionNotes?: string | null
  createdAt: string
}

export interface BackendPaperDecisionDto {
  id: string
  decisionType: DecisionTypeCode
  decisionDate: string
  commentsToAuthor?: string | null
  internalNotes?: string | null
}

export interface BackendPaperReviewSummaryDto {
  assignmentId: string
  reviewerDisplayName: string
  status: ReviewAssignmentStatusCode
  dueDate: string
  score?: number | null
  recommendation?: DecisionTypeCode | null
  evaluationSummary?: string | null
  strengths?: string | null
  weaknesses?: string | null
  detailedComments?: string | null
  confidentialCommentsToChair?: string | null
}

export interface BackendPaperDto {
  id: string
  conferenceId: string
  conferenceAcronym: string
  conferenceTitle: string
  code: string
  title: string
  abstract: string
  keywords?: string | null
  primaryTopicId?: string | null
  primaryTopicName?: string | null
  status: PaperStatusCode
  submittedByUserId: string
  documentId?: string | null
  plagiarismRate?: number | null
  plagiarismStatus?: string | null
  aiSummary?: string | null
  aiConfidence?: number | null
  createdAt: string
  updatedAt?: string | null
  authors: BackendPaperAuthorDto[]
  versions: BackendPaperVersionDto[]
  reviews: BackendPaperReviewSummaryDto[]
  decisions: BackendPaperDecisionDto[]
}

export interface CreatePaperPayload {
  conferenceId: string
  title: string
  abstract: string
  keywords?: string
  primaryTopicId?: string
  documentId?: string
  fileName?: string
  fileSize?: number
  submissionNotes?: string
  authors?: {
    fullName: string
    email: string
    organization: string
    country: string
    isCorresponding: boolean
  }[]
}

export interface UpdatePaperPayload {
  title: string
  abstract: string
  keywords?: string
  primaryTopicId?: string
}

export interface MakeDecisionPayload {
  decisionType: DecisionTypeCode
  commentsToAuthor?: string
  internalNotes?: string
}

export const papersApi = {
  getAll: async (params?: {
    conferenceId?: string
    status?: PaperStatusCode
    search?: string
  }): Promise<BackendPaperDto[]> => {
    const response = await axiosClient.get<ApiResponse<BackendPaperDto[]>>('/papers', {
      params,
    })
    return unwrapApiResponse(response.data)
  },

  getById: async (id: string): Promise<BackendPaperDto> => {
    const response = await axiosClient.get<ApiResponse<BackendPaperDto>>(`/papers/${id}`)
    return unwrapApiResponse(response.data)
  },

  submit: async (payload: CreatePaperPayload): Promise<BackendPaperDto> => {
    const response = await axiosClient.post<ApiResponse<BackendPaperDto>>('/papers', payload)
    return unwrapApiResponse(response.data)
  },

  update: async (id: string, payload: UpdatePaperPayload): Promise<BackendPaperDto> => {
    const response = await axiosClient.put<ApiResponse<BackendPaperDto>>(`/papers/${id}`, payload)
    return unwrapApiResponse(response.data)
  },

  addVersion: async (
    id: string,
    payload: {
      documentId: string
      fileName: string
      fileSize: number
      submissionNotes?: string
    },
  ): Promise<BackendPaperDto> => {
    const response = await axiosClient.post<ApiResponse<BackendPaperDto>>(
      `/papers/${id}/versions`,
      payload,
    )
    return unwrapApiResponse(response.data)
  },

  withdraw: async (id: string): Promise<BackendPaperDto> => {
    const response = await axiosClient.post<ApiResponse<BackendPaperDto>>(
      `/papers/${id}/withdraw`,
    )
    return unwrapApiResponse(response.data)
  },

  saveAiAnalysis: async (
    id: string,
    payload: {
      aiSummary?: string
      aiConfidence?: number
      plagiarismRate?: number
      plagiarismStatus?: string
    },
  ): Promise<BackendPaperDto> => {
    const response = await axiosClient.put<ApiResponse<BackendPaperDto>>(
      `/papers/${id}/ai-analysis`,
      payload,
    )
    return unwrapApiResponse(response.data)
  },

  makeDecision: async (id: string, payload: MakeDecisionPayload): Promise<BackendPaperDto> => {
    const response = await axiosClient.post<ApiResponse<BackendPaperDto>>(
      `/papers/${id}/decision`,
      payload,
    )
    return unwrapApiResponse(response.data)
  },
}
