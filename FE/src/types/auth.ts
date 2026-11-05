export interface LoginRequest {
  email: string
  password: string
  role?: string
}

export interface AuthResponse {
  accessToken: string
  refreshToken?: string
  user: {
    id: string
    email: string
    fullName: string
    role: string
  }
}
