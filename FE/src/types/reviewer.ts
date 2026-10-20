export type ReviewerStatus = 'Đã nhận lời' | 'Chờ phản hồi' | 'Từ chối'

export interface ReviewerItem {
  id: string
  name: string
  academicTitle: string // e.g. "PGS.TS"
  institution: string // e.g. "ĐH Bách khoa Hà Nội"
  avatar: string
  expertise: string[]
  assignedPapersCount: number
  maxPapersCount: number
  status: ReviewerStatus
  matchScore: number // e.g. 94%
  completedReviewsCount?: number
  avgResponseDays?: number
  rating?: number
  email?: string
}

export interface ReviewerStats {
  totalReviewers: number
  activeReviewers: number
  avgPapersPerReviewer: number
  responseRate: number
  responseRateDiff: number
}
