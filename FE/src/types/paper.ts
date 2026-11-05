export type PaperStatus =
  | 'Mới'
  | 'Mới nộp'
  | 'Đang xử lý'
  | 'Đã gán phản biện'
  | 'Chờ gợi ý phản biện'
  | 'Đang tóm tắt AI'
  | 'Hoàn tất'
  | 'Chấp nhận'
  | 'Từ chối'
  | 'Đang xét'

export interface PaperAuthor {
  name: string
  affiliation: string
  isPresenter?: boolean
  email?: string
}

export interface ReviewerSuggestion {
  id: string
  name: string
  title: string
  avatar?: string
  expertise: string[]
  matchPercentage: number
  hasSlot: boolean
  remainingSlots?: number
  reason: string
}

export interface PaperItem {
  id: string
  code: string // e.g. "#SUB-0128"
  title: string
  authors: string | string[]
  authorDetails?: PaperAuthor[]
  topics: string[]
  aiConfidence?: number // percentage e.g. 92
  status: PaperStatus
  submissionDate: string
  assignedReviewers?: {
    id: string
    name: string
    title: string
    avatar?: string
  }[]
  abstract?: string
  keywords?: string[]
  pdfFileName?: string
  pdfFileSize?: string
  totalPages?: number
  plagiarismRate?: number
  plagiarismStatus?: string
  aiSummary?: string
  topicPredictions?: {
    topic: string
    percentage: number
  }[]
  suggestedReviewers?: ReviewerSuggestion[]
}
