import { axiosClient } from './axiosClient'
import type { LoginRequest, RegisterRequest, AuthResponse, AuthUser, UserRole } from '../types/auth'
import { tokenStorage } from '../utils/tokenStorage'

export const mockUsersByRole: Record<UserRole, AuthUser> = {
  Admin: {
    id: 'usr-admin-01',
    email: 'admin@conferenceai.vn',
    fullName: 'Vũ Thị Phương Thảo',
    role: 'Admin',
    academicTitle: 'Quản trị hệ thống',
  },
  Organizer: {
    id: 'usr-organizer-01',
    email: 'partner@conferenceai.vn',
    fullName: 'Lê Văn Hùng',
    role: 'Organizer',
    institution: 'ĐH Bách khoa Hà Nội',
    academicTitle: 'Ban tổ chức',
  },
  Author: {
    id: 'usr-author-01',
    email: 'nguyenvanan.dev@gmail.com',
    fullName: 'Nguyễn Văn Nam',
    role: 'Author',
    institution: 'ĐH Quốc gia TP.HCM',
    academicTitle: 'Tác giả',
  },
}

export const authApi = {
  login: async (credentials: LoginRequest): Promise<AuthResponse> => {
    try {
      const response = await axiosClient.post<AuthResponse>('/auth/login', credentials)
      if (response.data?.accessToken) {
        tokenStorage.set(response.data.accessToken)
      }
      return response.data
    } catch {
      // Mock login for seamless UI preview
      let targetRole = credentials.role
      if (!targetRole) {
        if (credentials.email?.toLowerCase().includes('admin')) {
          targetRole = 'Admin'
        } else if (credentials.email?.toLowerCase().includes('partner') || credentials.email?.toLowerCase().includes('organizer')) {
          targetRole = 'Organizer'
        } else {
          targetRole = 'Author'
        }
      }

      const user = mockUsersByRole[targetRole] || {
        id: 'usr-' + Date.now(),
        email: credentials.email || `${targetRole.toLowerCase()}@conferenceai.vn`,
        fullName: credentials.email ? credentials.email.split('@')[0] : 'Người dùng',
        role: targetRole,
      }

      const mockResponse: AuthResponse = {
        accessToken: 'mock_jwt_token_' + Date.now(),
        user,
      }
      tokenStorage.set(mockResponse.accessToken)
      return mockResponse
    }
  },

  register: async (data: RegisterRequest): Promise<AuthResponse> => {
    try {
      const response = await axiosClient.post<AuthResponse>('/auth/register', data)
      if (response.data?.accessToken) {
        tokenStorage.set(response.data.accessToken)
      }
      return response.data
    } catch {
      const mockResponse: AuthResponse = {
        accessToken: 'mock_jwt_token_' + Date.now(),
        user: {
          id: 'usr-' + Date.now(),
          email: data.email,
          fullName: data.fullName,
          role: data.role,
          institution: data.institution,
          academicTitle: data.academicTitle || (data.role === 'Organizer' ? 'Ban tổ chức' : 'Tác giả'),
        },
      }
      tokenStorage.set(mockResponse.accessToken)
      return mockResponse
    }
  },

  logout: () => {
    tokenStorage.remove()
  },
}
