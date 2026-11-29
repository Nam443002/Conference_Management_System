import axios from 'axios'
import { tokenStorage } from '../utils/tokenStorage'

export const axiosClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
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
    if (error.response?.status === 401) {
      tokenStorage.remove()
    }

    return Promise.reject(error)
  },
)