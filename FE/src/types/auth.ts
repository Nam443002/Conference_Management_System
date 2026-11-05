export type UserRole = 'Admin' | 'Organizer' | 'Author'

export interface LoginRequest {
  email: string
  password: string
  role?: UserRole
}

export interface RegisterRequest {
  fullName: string
  email: string
  password: string
  confirmPassword: string
  role: UserRole
  institution?: string
  academicTitle?: string
}

export interface AuthUser {
  id: string
  email: string
  fullName: string
  role: UserRole
  institution?: string
  academicTitle?: string
  avatar?: string
}

export interface AuthResponse {
  accessToken: string
  refreshToken?: string
  user: AuthUser
}
