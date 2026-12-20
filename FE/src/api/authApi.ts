import { axiosClient } from './axiosClient'
import { unwrapApiResponse, type ApiResponse } from '../types/apiResponse'
import {
  normalizeRole,
  pickPrimaryRole,
  type AuthResponse,
  type AuthUser,
  type BackendUserProfileDto,
  type ChangePasswordRequest,
  type ForgotPasswordRequest,
  type LoginRequest,
  type RegisterRequest,
  type ResendVerificationRequest,
  type ResetPasswordRequest,
  type UpdateProfileRequest,
  type VerifyEmailRequest,
} from '../types/auth'
import { tokenStorage } from '../utils/tokenStorage'

interface BackendLoginResponseDto {
  accessToken: string
  expiresAtUtc: string
  user: BackendUserProfileDto
}

export function mapProfileDtoToAuthUser(dto: BackendUserProfileDto): AuthUser {
  const roles = (dto.roles ?? []).map((r) => normalizeRole(r))
  const safeRoles = roles.length > 0 ? roles : (['Author'] as AuthUser['roles'])
  return {
    id: dto.id,
    email: dto.email,
    fullName: dto.fullName,
    roles: safeRoles,
    role: pickPrimaryRole(safeRoles),
    organization: dto.organization,
    institution: dto.organization,
    country: dto.country,
    academicTitle: dto.academicTitle ?? undefined,
    department: dto.department ?? undefined,
    phoneNumber: dto.phoneNumber ?? undefined,
    orcid: dto.orcid ?? undefined,
    researchFields: dto.researchFields ?? undefined,
    profileUrl: dto.profileUrl ?? undefined,
    status: dto.status,
    emailVerifiedAt: dto.emailVerifiedAt,
    lastLoginAt: dto.lastLoginAt,
  }
}

export const authApi = {
  login: async (credentials: LoginRequest): Promise<AuthResponse> => {
    const response = await axiosClient.post<ApiResponse<BackendLoginResponseDto>>(
      '/auth/login',
      credentials,
    )
    const data = unwrapApiResponse(response.data)
    if (!data.accessToken || !data.user) {
      throw new Error('Máy chủ không trả về thông tin phiên đăng nhập hợp lệ.')
    }
    tokenStorage.set(data.accessToken)
    return {
      accessToken: data.accessToken,
      expiresAtUtc: data.expiresAtUtc,
      user: mapProfileDtoToAuthUser(data.user),
    }
  },

  register: async (payload: RegisterRequest): Promise<{ message: string }> => {
    const response = await axiosClient.post<ApiResponse<null>>('/auth/register', payload)
    if (!response.data.success) {
      throw new Error(response.data.message || 'Đăng ký tài khoản thất bại.')
    }
    return {
      message:
        response.data.message ||
        'Đăng ký thành công. Vui lòng kiểm tra email để xác minh tài khoản.',
    }
  },

  verifyEmail: async (payload: VerifyEmailRequest): Promise<{ message: string }> => {
    const response = await axiosClient.post<ApiResponse<null>>('/auth/verify-email', payload)
    if (!response.data.success) {
      throw new Error(response.data.message || 'Xác minh email thất bại.')
    }
    return { message: response.data.message || 'Xác minh email thành công.' }
  },

  resendVerification: async (
    payload: ResendVerificationRequest,
  ): Promise<{ message: string }> => {
    const response = await axiosClient.post<ApiResponse<null>>(
      '/auth/resend-verification',
      payload,
    )
    if (!response.data.success) {
      throw new Error(response.data.message || 'Không thể gửi lại mã xác minh.')
    }
    return { message: response.data.message || 'Mã xác minh mới đã được gửi.' }
  },

  forgotPassword: async (payload: ForgotPasswordRequest): Promise<{ message: string }> => {
    const response = await axiosClient.post<ApiResponse<null>>(
      '/auth/forgot-password',
      payload,
    )
    if (!response.data.success) {
      throw new Error(response.data.message || 'Không thể gửi yêu cầu đặt lại mật khẩu.')
    }
    return {
      message:
        response.data.message ||
        'Nếu email tồn tại trong hệ thống, mã đặt lại mật khẩu sẽ được gửi.',
    }
  },

  resetPassword: async (payload: ResetPasswordRequest): Promise<{ message: string }> => {
    const response = await axiosClient.post<ApiResponse<null>>(
      '/auth/reset-password',
      payload,
    )
    if (!response.data.success) {
      throw new Error(response.data.message || 'Đặt lại mật khẩu thất bại.')
    }
    return { message: response.data.message || 'Đặt lại mật khẩu thành công.' }
  },

  getMe: async (): Promise<AuthUser> => {
    const response = await axiosClient.get<ApiResponse<BackendUserProfileDto>>('/auth/me')
    const data = unwrapApiResponse(response.data)
    return mapProfileDtoToAuthUser(data)
  },

  updateProfile: async (payload: UpdateProfileRequest): Promise<AuthUser> => {
    const response = await axiosClient.put<ApiResponse<BackendUserProfileDto>>(
      '/auth/profile',
      payload,
    )
    const data = unwrapApiResponse(response.data)
    return mapProfileDtoToAuthUser(data)
  },

  changePassword: async (payload: ChangePasswordRequest): Promise<{ message: string }> => {
    const response = await axiosClient.post<ApiResponse<null>>(
      '/auth/change-password',
      payload,
    )
    if (!response.data.success) {
      throw new Error(response.data.message || 'Đổi mật khẩu thất bại.')
    }
    return { message: response.data.message || 'Đổi mật khẩu thành công.' }
  },

  logout: () => {
    tokenStorage.remove()
  },
}
