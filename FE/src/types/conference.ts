export interface ConferenceOverview {
  id: string
  name: string
  code: string // ICSE 2026
  description: string
  totalSubmissions: number
  aiClassified: number
  pendingReview: number
  completedReview: number
  topicDistribution: {
    name: string
    percentage: number
    color?: string
  }[]
  weeklyProgress: {
    week: string
    count: number
  }[]
}

export interface UserProfile {
  id: string
  name: string
  title: string
  email: string
  role: 'Admin' | 'Organizer' | 'Reviewer' | 'Author'
  avatar: string
}
