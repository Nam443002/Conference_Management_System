import { axiosClient } from './axiosClient'
import { unwrapApiResponse, type ApiResponse } from '../types/apiResponse'

export interface AuditLogDto {
  id: string
  actorUserId?: string | null
  actorEmail?: string | null
  action: string
  entityName: string
  entityId?: string | null
  conferenceId?: string | null
  details?: string | null
  createdAt: string
}

export const auditLogsApi = {
  getAll: async (params?: { entityName?: string; action?: string }): Promise<AuditLogDto[]> => {
    const response = await axiosClient.get<ApiResponse<AuditLogDto[]>>('/audit-logs', {
      params,
    })
    return unwrapApiResponse(response.data)
  },

  getByConference: async (conferenceId: string): Promise<AuditLogDto[]> => {
    const response = await axiosClient.get<ApiResponse<AuditLogDto[]>>(
      `/audit-logs/conferences/${conferenceId}`,
    )
    return unwrapApiResponse(response.data)
  },
}
