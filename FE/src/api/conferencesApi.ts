import { axiosClient } from './axiosClient'
import { unwrapApiResponse, type ApiResponse } from '../types/apiResponse'
import type { AuditLogDto } from './auditLogsApi'

export type ConferenceStatusValue = 1 | 2 | 3 | 4 | 5 | 6
export type TopicStatusValue = 1 | 2
export type DeadlineTypeValue = 1 | 2 | 3 | 4 | 5 | 6 | 7

export interface TopicDto {
  id: string
  conferenceId: string
  name: string
  description?: string | null
  status: TopicStatusValue
  createdAt: string
}

export interface DeadlineDto {
  id: string
  conferenceId: string
  type: DeadlineTypeValue
  name: string
  dueDate: string
  description?: string | null
  createdAt: string
}

export interface ConferenceDto {
  id: string
  title: string
  acronym: string
  description: string
  theme?: string | null
  startDate: string
  endDate: string
  location?: string | null
  reviewCriteria?: string | null
  status: ConferenceStatusValue
  createdBy?: string | null
  createdAt: string
  topics: TopicDto[]
  deadlines: DeadlineDto[]
}

export interface CreateConferencePayload {
  title: string
  acronym: string
  description: string
  theme?: string
  startDate: string
  endDate: string
  location?: string
  reviewCriteria?: string
}

export interface CreateTopicPayload {
  name: string
  description?: string
  status?: TopicStatusValue
}

export interface UpdateTopicPayload {
  name: string
  description?: string
  status?: TopicStatusValue
}

export interface CreateDeadlinePayload {
  type: DeadlineTypeValue
  name: string
  dueDate: string
  description?: string
}

export interface UpdateDeadlinePayload {
  type?: DeadlineTypeValue
  name: string
  dueDate: string
  description?: string
}

export interface DashboardSummaryDto {
  totalUsers: number
  totalAuthors: number
  totalReviewers: number
  pendingReviewerRequests: number
  totalConferences: number
  openConferences: number
  underReviewConferences: number
  completedConferences: number
  totalTopics: number
  recentAuditLogs: AuditLogDto[]
}

export const conferencesApi = {
  getAll: async (params?: {
    status?: ConferenceStatusValue
    search?: string
  }): Promise<ConferenceDto[]> => {
    const response = await axiosClient.get<ApiResponse<ConferenceDto[]>>('/conferences', {
      params,
    })
    return unwrapApiResponse(response.data)
  },

  getById: async (id: string): Promise<ConferenceDto> => {
    const response = await axiosClient.get<ApiResponse<ConferenceDto>>(`/conferences/${id}`)
    return unwrapApiResponse(response.data)
  },

  create: async (payload: CreateConferencePayload): Promise<ConferenceDto> => {
    const response = await axiosClient.post<ApiResponse<ConferenceDto>>('/conferences', payload)
    return unwrapApiResponse(response.data)
  },

  update: async (id: string, payload: CreateConferencePayload): Promise<ConferenceDto> => {
    const response = await axiosClient.put<ApiResponse<ConferenceDto>>(
      `/conferences/${id}`,
      payload,
    )
    return unwrapApiResponse(response.data)
  },

  remove: async (id: string): Promise<void> => {
    const response = await axiosClient.delete<ApiResponse<null>>(`/conferences/${id}`)
    if (!response.data.success) {
      throw new Error(response.data.message || 'Không thể xóa hội thảo.')
    }
  },

  transition: async (
    id: string,
    action:
      | 'publish'
      | 'close-submission'
      | 'reopen-submission'
      | 'start-review'
      | 'complete'
      | 'archive',
  ): Promise<ConferenceDto> => {
    const response = await axiosClient.post<ApiResponse<ConferenceDto>>(
      `/conferences/${id}/${action}`,
    )
    return unwrapApiResponse(response.data)
  },

  changeStatus: async (
    id: string,
    status: ConferenceStatusValue,
  ): Promise<ConferenceDto> => {
    const response = await axiosClient.post<ApiResponse<ConferenceDto>>(
      `/conferences/${id}/status`,
      { status },
    )
    return unwrapApiResponse(response.data)
  },

  updateReviewCriteria: async (id: string, reviewCriteria: string): Promise<ConferenceDto> => {
    const response = await axiosClient.put<ApiResponse<ConferenceDto>>(
      `/conferences/${id}/review-criteria`,
      { reviewCriteria },
    )
    return unwrapApiResponse(response.data)
  },

  getTopics: async (conferenceId: string): Promise<TopicDto[]> => {
    const response = await axiosClient.get<ApiResponse<TopicDto[]>>(
      `/conferences/${conferenceId}/topics`,
    )
    return unwrapApiResponse(response.data)
  },

  createTopic: async (
    conferenceId: string,
    payload: CreateTopicPayload,
  ): Promise<TopicDto> => {
    const response = await axiosClient.post<ApiResponse<TopicDto>>(
      `/conferences/${conferenceId}/topics`,
      payload,
    )
    return unwrapApiResponse(response.data)
  },

  updateTopic: async (
    conferenceId: string,
    topicId: string,
    payload: UpdateTopicPayload,
  ): Promise<TopicDto> => {
    const response = await axiosClient.put<ApiResponse<TopicDto>>(
      `/conferences/${conferenceId}/topics/${topicId}`,
      payload,
    )
    return unwrapApiResponse(response.data)
  },

  changeTopicStatus: async (
    conferenceId: string,
    topicId: string,
    status: TopicStatusValue,
  ): Promise<TopicDto> => {
    const response = await axiosClient.patch<ApiResponse<TopicDto>>(
      `/conferences/${conferenceId}/topics/${topicId}/status`,
      { status },
    )
    return unwrapApiResponse(response.data)
  },

  toggleTopicStatus: async (
    conferenceId: string,
    topicId: string,
    activate: boolean,
  ): Promise<TopicDto> => {
    const response = await axiosClient.post<ApiResponse<TopicDto>>(
      `/conferences/${conferenceId}/topics/${topicId}/${activate ? 'activate' : 'deactivate'}`,
    )
    return unwrapApiResponse(response.data)
  },

  deleteTopic: async (conferenceId: string, topicId: string): Promise<void> => {
    const response = await axiosClient.delete<ApiResponse<null>>(
      `/conferences/${conferenceId}/topics/${topicId}`,
    )
    if (!response.data.success) {
      throw new Error(response.data.message || 'Không thể xóa chủ đề.')
    }
  },

  getDeadlines: async (conferenceId: string): Promise<DeadlineDto[]> => {
    const response = await axiosClient.get<ApiResponse<DeadlineDto[]>>(
      `/conferences/${conferenceId}/deadlines`,
    )
    return unwrapApiResponse(response.data)
  },

  createDeadline: async (
    conferenceId: string,
    payload: CreateDeadlinePayload,
  ): Promise<DeadlineDto> => {
    const response = await axiosClient.post<ApiResponse<DeadlineDto>>(
      `/conferences/${conferenceId}/deadlines`,
      payload,
    )
    return unwrapApiResponse(response.data)
  },

  updateDeadline: async (
    conferenceId: string,
    deadlineId: string,
    payload: UpdateDeadlinePayload,
  ): Promise<DeadlineDto> => {
    const response = await axiosClient.put<ApiResponse<DeadlineDto>>(
      `/conferences/${conferenceId}/deadlines/${deadlineId}`,
      payload,
    )
    return unwrapApiResponse(response.data)
  },

  deleteDeadline: async (conferenceId: string, deadlineId: string): Promise<void> => {
    const response = await axiosClient.delete<ApiResponse<null>>(
      `/conferences/${conferenceId}/deadlines/${deadlineId}`,
    )
    if (!response.data.success) {
      throw new Error(response.data.message || 'Không thể xóa mốc thời hạn.')
    }
  },

  getDashboardSummary: async (): Promise<DashboardSummaryDto> => {
    const response = await axiosClient.get<ApiResponse<DashboardSummaryDto>>(
      '/conferences/dashboard-summary',
    )
    return unwrapApiResponse(response.data)
  },
}
