import axios from 'axios'
import { tokenStorage } from '../utils/tokenStorage'

const USER_STORAGE_KEY = 'conference_ai_user'
const PUBLIC_AUTH_PATHS = [
  '/auth/login',
  '/auth/register',
  '/auth/verify-email',
  '/auth/resend-verification',
  '/auth/forgot-password',
  '/auth/reset-password',
]

export const axiosClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5070/api',
  headers: {
    'Content-Type': 'application/json',
  },
})

axiosClient.interceptors.request.use((config) => {
  const accessToken = tokenStorage.get()

  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`
  }

  if (config.data instanceof FormData) {
    config.headers.delete('Content-Type')
  }

  return config
})

axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status
    const requestUrl: string = error?.config?.url ?? ''
    const isPublicAuthRequest = PUBLIC_AUTH_PATHS.some((path) => requestUrl.includes(path))

    if (status === 401 && !isPublicAuthRequest) {
      tokenStorage.remove()
      localStorage.removeItem(USER_STORAGE_KEY)
      window.dispatchEvent(new CustomEvent('conferenceai:unauthorized'))
    }

    return Promise.reject(error)
  },
)
