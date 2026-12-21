import { axiosClient } from './axiosClient'
import { unwrapApiResponse, type ApiResponse } from '../types/apiResponse'
import type { BackendUserProfileDto } from '../types/auth'

export type ManagedUserDto = BackendUserProfileDto

export const usersApi = {
  getAll: async (): Promise<ManagedUserDto[]> => {
    const response = await axiosClient.get<ApiResponse<ManagedUserDto[]>>('/users')
    return unwrapApiResponse(response.data)
  },

  getById: async (id: string): Promise<ManagedUserDto> => {
    const response = await axiosClient.get<ApiResponse<ManagedUserDto>>(`/users/${id}`)
    return unwrapApiResponse(response.data)
  },

  lock: async (id: string): Promise<void> => {
    const response = await axiosClient.post<ApiResponse<null>>(`/users/${id}/lock`)
    if (!response.data.success) {
      throw new Error(response.data.message || 'Không thể khóa tài khoản.')
    }
  },

  unlock: async (id: string): Promise<void> => {
    const response = await axiosClient.post<ApiResponse<null>>(`/users/${id}/unlock`)
    if (!response.data.success) {
      throw new Error(response.data.message || 'Không thể mở khóa tài khoản.')
    }
  },

  updateRoles: async (id: string, roles: string[]): Promise<void> => {
    const response = await axiosClient.put<ApiResponse<null>>(`/users/${id}/roles`, { roles })
    if (!response.data.success) {
      throw new Error(response.data.message || 'Không thể cập nhật vai trò.')
    }
  },
}
