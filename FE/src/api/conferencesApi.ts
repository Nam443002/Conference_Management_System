import { axiosClient } from './axiosClient'
import type { ConferenceOverview } from '../types/conference'
import type { ApiResponse } from '../types/api'
import { mockConference } from '../mock/conferenceData'

export const conferencesApi = {
  getOverview: async (conferenceId?: string): Promise<ConferenceOverview> => {
    try {
      const response = await axiosClient.get<ApiResponse<ConferenceOverview> | ConferenceOverview>(
        conferenceId ? `/conferences/${conferenceId}/overview` : '/conferences/current'
      )
      const data = response.data
      if (data && 'topicDistribution' in data && Array.isArray(data.topicDistribution)) {
        return data as ConferenceOverview
      }
      if (data && 'data' in data && data.data && Array.isArray(data.data.topicDistribution)) {
        return data.data
      }
      return mockConference
    } catch {
      return mockConference
    }
  },
}
