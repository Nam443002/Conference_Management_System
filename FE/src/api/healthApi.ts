import { axiosClient } from './axiosClient'
import type { ApiResponse } from '../types/apiResponse'

interface HealthData {
  status: string
  service: string
  utcTime: string
}

export interface DatabaseHealthData {
  status?: string
  database: string
  utcTime?: string
}

export async function getHealth() {
  const response =
    await axiosClient.get<ApiResponse<HealthData>>(
      '/health',
    )

  return response.data
}

export async function getDatabaseHealth() {
  const response =
    await axiosClient.get<ApiResponse<DatabaseHealthData>>(
      '/health/database',
    )

  return response.data
}