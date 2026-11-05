import { axiosClient } from './axiosClient'
import type { ReportData } from '../types/report'
import type { ApiResponse } from '../types/api'
import { mockReportData } from '../mock/conferenceData'

export const reportsApi = {
  getSummaryReport: async (conferenceId?: string): Promise<ReportData> => {
    try {
      const response = await axiosClient.get<ApiResponse<ReportData> | ReportData>(
        conferenceId ? `/reports/${conferenceId}/summary` : '/reports/summary'
      )
      const data = response.data
      if (data && 'acceptanceStats' in data && Array.isArray(data.topicDistribution)) {
        return data as ReportData
      }
      if (data && 'data' in data && data.data && Array.isArray(data.data.topicDistribution)) {
        return data.data
      }
      return mockReportData
    } catch {
      return mockReportData
    }
  },
}
