export interface TopicCount {
  topic: string
  count: number
}

export interface MonthlyProgress {
  month: string
  submittedCount: number
  reviewedCount: number
}

export interface AcceptanceStats {
  accepted: number
  acceptedPercent: number
  rejected: number
  rejectedPercent: number
  pending: number
  pendingPercent: number
  total: number
}

export interface TopReviewer {
  rank: number
  name: string
  academicTitle?: string
  avatar: string
  reviewedCount: number
  avgResponseDays: number
  rating: number
}

export interface ReportData {
  conferenceName: string
  aiSummary: string
  totalSubmissions: number
  totalCountries: number
  growthPercent: number
  topicDistribution: TopicCount[]
  timelineProgress: MonthlyProgress[]
  acceptanceStats: AcceptanceStats
  topTopics: { topic: string; count: number }[]
  topReviewers: TopReviewer[]
  aiRecommendations: string[]
}
