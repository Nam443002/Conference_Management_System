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
  conferenceCreatedBy?: string
  conferenceStatus?: number
  canManagePaper?: boolean
  conferenceAcronym: string
  conferenceTitle: string
  submissionDeadline?: string | null
  reviewDeadline?: string | null
  cameraReadyDeadline?: string | null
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

function toNullableGuid(value?: string | null): string | null {
  if (!value) return null
  const trimmed = value.trim()
  if (!trimmed) return null

  const cleanHex = trimmed.replace(/-/g, '')
  if (/^[a-f0-9]{32}$/i.test(cleanHex)) {
    return `${cleanHex.slice(0, 8)}-${cleanHex.slice(8, 12)}-${cleanHex.slice(12, 16)}-${cleanHex.slice(16, 20)}-${cleanHex.slice(20)}`
  }

  return trimmed
}

export interface CreatePaperPayload {
  conferenceId: string
  title: string
  abstract: string
  keywords?: string | null
  primaryTopicId?: string | null
  documentId?: string | null
  fileName?: string | null
  fileSize?: number | null
  submissionNotes?: string | null
  authors?: {
    fullName: string
    email: string
    organization: string
    country: string
    isCorresponding: boolean
  }[] | null
}

export interface UpdatePaperPayload {
  title: string
  abstract: string
  keywords?: string | null
  primaryTopicId?: string | null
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
    const normalizedPayload = {
      conferenceId: toNullableGuid(payload.conferenceId) ?? payload.conferenceId,
      title: payload.title.trim(),
      abstract: payload.abstract.trim(),
      keywords: payload.keywords?.trim() || null,
      primaryTopicId: toNullableGuid(payload.primaryTopicId),
      documentId: toNullableGuid(payload.documentId),
      fileName: payload.fileName?.trim() || null,
      fileSize: payload.fileSize ?? null,
      submissionNotes: payload.submissionNotes?.trim() || null,
      authors: payload.authors && payload.authors.length > 0 ? payload.authors : null,
    }
    const response = await axiosClient.post<ApiResponse<BackendPaperDto>>(
      '/papers',
      normalizedPayload,
      { headers: { 'Content-Type': 'application/json' } },
    )
    return unwrapApiResponse(response.data)
  },

  update: async (id: string, payload: UpdatePaperPayload): Promise<BackendPaperDto> => {
    const normalizedPayload = {
      title: payload.title.trim(),
      abstract: payload.abstract.trim(),
      keywords: payload.keywords?.trim() || null,
      primaryTopicId: toNullableGuid(payload.primaryTopicId),
    }
    const response = await axiosClient.put<ApiResponse<BackendPaperDto>>(
      `/papers/${id}`,
      normalizedPayload,
      { headers: { 'Content-Type': 'application/json' } },
    )
    return unwrapApiResponse(response.data)
  },

  addVersion: async (
    id: string,
    payload: {
      documentId: string
      fileName: string
      fileSize: number
      submissionNotes?: string | null
    },
  ): Promise<BackendPaperDto> => {
    const normalizedPayload = {
      documentId: toNullableGuid(payload.documentId) ?? payload.documentId,
      fileName: payload.fileName.trim(),
      fileSize: payload.fileSize,
      submissionNotes: payload.submissionNotes?.trim() || null,
    }
    const response = await axiosClient.post<ApiResponse<BackendPaperDto>>(
      `/papers/${id}/versions`,
      normalizedPayload,
      { headers: { 'Content-Type': 'application/json' } },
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
