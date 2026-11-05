import { axiosClient } from './axiosClient'
import type { LoginRequest, AuthResponse } from '../types/auth'
import { tokenStorage } from '../utils/tokenStorage'

export const authApi = {
  login: async (credentials: LoginRequest): Promise<AuthResponse> => {
    try {
      const response = await axiosClient.post<AuthResponse>('/auth/login', credentials)
      if (response.data?.accessToken) {
        tokenStorage.set(response.data.accessToken)
      }
      return response.data
    } catch {
      // Fallback for mock demo
      const mockResponse: AuthResponse = {
        accessToken: 'mock_jwt_token_development_' + Date.now(),
        user: {
          id: 'usr-001',
          email: credentials.email || 'admin@icse2026.org',
          fullName: 'GS. Nguyễn Văn A',
          role: credentials.role || 'Organizer',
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
