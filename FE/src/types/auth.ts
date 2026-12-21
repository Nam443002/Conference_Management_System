export type UserRole = 'Administrator' | 'Organizer' | 'Author' | 'Reviewer'

export function normalizeRole(role?: string | null): UserRole {
  switch (role?.trim().toLowerCase()) {
    case 'admin':
    case 'administrator':
      return 'Administrator'
    case 'organizer':
      return 'Organizer'
    case 'reviewer':
      return 'Reviewer'
    default:
      return 'Author'
  }
}

export function pickPrimaryRole(roles: UserRole[]): UserRole {
  if (roles.includes('Administrator')) return 'Administrator'
  if (roles.includes('Organizer')) return 'Organizer'
  if (roles.includes('Reviewer')) return 'Reviewer'
  return 'Author'
}

export interface LoginRequest {
  email: string
  password: string
}

export interface RegisterRequest {
  fullName: string
  email: string
  password: string
  confirmPassword: string
  organization: string
  country: string
  acceptTerms: boolean
  academicTitle?: string
  department?: string
  phoneNumber?: string
  orcid?: string
  researchFields?: string
  profileUrl?: string
}

export interface VerifyEmailRequest {
  email: string
  verificationCode: string
}

export interface ResendVerificationRequest {
  email: string
}

export interface ForgotPasswordRequest {
  email: string
}

export interface ResetPasswordRequest {
  email: string
  verificationCode: string
  newPassword: string
  confirmNewPassword: string
}

export interface UpdateProfileRequest {
  fullName: string
  organization: string
  country: string
  academicTitle?: string
  department?: string
  phoneNumber: string
  orcid?: string
  researchFields?: string
  profileUrl?: string
}

export interface ChangePasswordRequest {
  currentPassword: string
  newPassword: string
  confirmNewPassword: string
}

export interface BackendUserProfileDto {
  id: string
  fullName: string
  email: string
  organization: string
  country: string
  academicTitle?: string | null
  department?: string | null
  phoneNumber?: string | null
  orcid?: string | null
  researchFields?: string | null
  profileUrl?: string | null
  avatarUrl?: string | null
  academicProofFileName?: string | null
  hasAcademicProof?: boolean
  status: number
  emailVerifiedAt?: string | null
  lastLoginAt?: string | null
  roles: string[]
}

export interface AuthUser {
  id: string
  email: string
  fullName: string
  role: UserRole
  roles: UserRole[]
  organization?: string
  country?: string
  institution?: string
  academicTitle?: string
  department?: string
  phoneNumber?: string
  orcid?: string
  researchFields?: string
  profileUrl?: string
  avatarUrl?: string | null
  academicProofFileName?: string | null
  hasAcademicProof?: boolean
  status?: number
  emailVerifiedAt?: string | null
  lastLoginAt?: string | null
}

export interface AuthResponse {
  accessToken: string
  expiresAtUtc?: string
  user: AuthUser
}
