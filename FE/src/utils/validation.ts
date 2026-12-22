import { isStrongPassword } from './passwordStrength'

export const BE_LIMITS = {
  FULL_NAME_MAX: 200,
  EMAIL_MAX: 255,
  ORGANIZATION_MAX: 300,
  COUNTRY_MAX: 100,
  ACADEMIC_TITLE_MAX: 100,
  DEPARTMENT_MAX: 300,
  PHONE_MAX: 30,
  ORCID_MAX: 50,
  PROFILE_URL_MAX: 500,
  RESEARCH_FIELDS_MAX: 1000,
  REVIEWER_INSTITUTION_MAX: 300,
  REVIEWER_EXPERTISE_MAX: 1000,
  CONFERENCE_TITLE_MAX: 500,
  CONFERENCE_ACRONYM_MAX: 50,
  CONFERENCE_DESCRIPTION_MAX: 4000,
  CONFERENCE_THEME_MAX: 300,
  CONFERENCE_LOCATION_MAX: 300,
  CONFERENCE_CRITERIA_MAX: 4000,
  TOPIC_NAME_MAX: 200,
  TOPIC_DESCRIPTION_MAX: 1000,
  DEADLINE_NAME_MAX: 200,
  DEADLINE_DESCRIPTION_MAX: 1000,
  PAPER_TITLE_MAX: 500,
  PAPER_ABSTRACT_MAX: 5000,
  PAPER_KEYWORDS_MAX: 500,
  PAPER_NOTES_MAX: 1000,
  REVIEW_SCORE_MIN: 0,
  REVIEW_SCORE_MAX: 10,
  REVIEW_SUMMARY_MAX: 2000,
  REVIEW_STRENGTHS_MAX: 4000,
  REVIEW_WEAKNESSES_MAX: 4000,
  REVIEW_DETAILED_COMMENTS_MAX: 8000,
  REVIEW_CONFIDENTIAL_MAX: 4000,
  ASSIGN_NOTE_MAX: 1000,
  DECISION_COMMENTS_MAX: 4000,
  DECISION_INTERNAL_NOTES_MAX: 4000,
  MAX_AVATAR_BYTES: 5 * 1024 * 1024,
  MAX_ACADEMIC_PROOF_BYTES: 10 * 1024 * 1024,
  MAX_PDF_BYTES: 26_214_400,
} as const

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const PHONE_FORMAT_REGEX = /^\+?[0-9\s\-().]+$/
const ORCID_REGEX = /^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/i
const OTP_REGEX = /^\d{6}$/
const ACRONYM_REGEX = /^[A-Za-z0-9][A-Za-z0-9\-_.\s]*$/

export function validateRequired(
  value: string | null | undefined,
  label: string,
): string | null {
  if (!value || !value.trim()) {
    return `Vui lòng nhập ${label.toLowerCase()}.`
  }
  return null
}

export function validateLength(
  value: string | null | undefined,
  label: string,
  options: { min?: number; max?: number; trim?: boolean } = {},
): string | null {
  const { min, max, trim = true } = options
  const raw = value ?? ''
  const target = trim ? raw.trim() : raw

  if (!target) return null

  if (typeof min === 'number' && target.length < min) {
    return `${label} phải có ít nhất ${min} ký tự.`
  }
  if (typeof max === 'number' && target.length > max) {
    return `${label} không được vượt quá ${max} ký tự (hiện tại ${target.length}).`
  }
  return null
}

export function validateEmail(value: string, label = 'Email'): string | null {
  const trimmed = value.trim()
  if (!trimmed) {
    return `Vui lòng nhập ${label.toLowerCase()}.`
  }
  if (trimmed.length > BE_LIMITS.EMAIL_MAX) {
    return `${label} không được vượt quá ${BE_LIMITS.EMAIL_MAX} ký tự.`
  }
  if (!EMAIL_REGEX.test(trimmed)) {
    return 'Email không đúng định dạng (VD: name@university.edu.vn).'
  }
  return null
}

export function validateStrongPassword(
  password: string,
  currentPassword?: string,
): string | null {
  if (!password) {
    return 'Vui lòng nhập mật khẩu.'
  }
  if (!isStrongPassword(password)) {
    return 'Mật khẩu phải có ít nhất 8 ký tự, gồm chữ hoa, chữ thường, chữ số và ký tự đặc biệt.'
  }
  if (currentPassword && password === currentPassword) {
    return 'Mật khẩu mới phải khác mật khẩu hiện tại.'
  }
  return null
}

export function validateConfirmPassword(
  password: string,
  confirmPassword: string,
): string | null {
  if (!confirmPassword) {
    return 'Vui lòng nhập lại mật khẩu để xác nhận.'
  }
  if (password !== confirmPassword) {
    return 'Mật khẩu xác nhận chưa khớp.'
  }
  return null
}

export function validateOtpCode(value: string, digits = 6): string | null {
  const trimmed = value.trim()
  if (!trimmed) {
    return `Vui lòng nhập mã xác minh ${digits} chữ số.`
  }
  if (digits === 6 ? !OTP_REGEX.test(trimmed) : !new RegExp(`^\\d{${digits}}$`).test(trimmed)) {
    return `Mã xác minh phải gồm đúng ${digits} chữ số.`
  }
  return null
}

export function validatePhone(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) {
    return 'Vui lòng nhập số điện thoại.'
  }
  if (trimmed.length > BE_LIMITS.PHONE_MAX) {
    return `Số điện thoại không được vượt quá ${BE_LIMITS.PHONE_MAX} ký tự.`
  }
  if (!PHONE_FORMAT_REGEX.test(trimmed)) {
    return 'Số điện thoại chỉ được chứa chữ số và ký tự +, -, khoảng trắng.'
  }
  const digitCount = (trimmed.match(/\d/g) ?? []).length
  if (digitCount < 9 || digitCount > 15) {
    return 'Số điện thoại cần có từ 9 đến 15 chữ số (VD: +84912345678).'
  }
  return null
}

export function validateOrcid(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  if (trimmed.length > BE_LIMITS.ORCID_MAX) {
    return `ORCID không được vượt quá ${BE_LIMITS.ORCID_MAX} ký tự.`
  }
  if (!ORCID_REGEX.test(trimmed)) {
    return 'ORCID chưa đúng định dạng 0000-0000-0000-000X.'
  }
  return null
}

export function validateUrl(
  value: string,
  label = 'Đường dẫn',
  max = BE_LIMITS.PROFILE_URL_MAX,
): string | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  if (trimmed.length > max) {
    return `${label} không được vượt quá ${max} ký tự.`
  }
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return `${label} phải bắt đầu bằng http:// hoặc https://.`
    }
    return null
  } catch {
    return `${label} không đúng định dạng URL (VD: https://scholar.google.com/...).`
  }
}

export function validateAcronym(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) {
    return 'Vui lòng nhập tên viết tắt (Acronym).'
  }
  if (trimmed.length > BE_LIMITS.CONFERENCE_ACRONYM_MAX) {
    return `Acronym không được vượt quá ${BE_LIMITS.CONFERENCE_ACRONYM_MAX} ký tự.`
  }
  if (!ACRONYM_REGEX.test(trimmed)) {
    return 'Acronym chỉ nên chứa chữ cái, chữ số, dấu gạch ngang hoặc gạch dưới.'
  }
  return null
}

export function validateDateOrder(
  startDate: string,
  endDate: string,
  options: {
    startLabel?: string
    endLabel?: string
    allowEqual?: boolean
  } = {},
): string | null {
  const {
    startLabel = 'Thời gian bắt đầu',
    endLabel = 'Thời gian kết thúc',
    allowEqual = false,
  } = options

  if (!startDate || !endDate) return null
  const startMs = Date.parse(startDate)
  const endMs = Date.parse(endDate)
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) {
    return 'Định dạng ngày giờ chưa hợp lệ.'
  }
  if (allowEqual ? startMs > endMs : startMs >= endMs) {
    return allowEqual
      ? `${endLabel} phải bằng hoặc sau ${startLabel.toLowerCase()}.`
      : `${endLabel} phải sau ${startLabel.toLowerCase()}.`
  }
  return null
}

const DEADLINE_STAGE_ORDER: Record<number, number> = {
  1: 1, // Abstract
  2: 2, // Full Paper
  3: 3, // Review
  5: 4, // Notification
  4: 5, // Camera-Ready
  6: 6, // Registration
}

const DEADLINE_STAGE_NAMES: Record<number, string> = {
  1: 'Nộp tóm tắt',
  2: 'Nộp toàn văn',
  3: 'Hạn phản biện',
  5: 'Thông báo kết quả',
  4: 'Bản in cuối (Camera-Ready)',
  6: 'Đăng ký tham dự',
}

export function validateDeadlineChronology(
  type: number,
  dueDateValue: string,
  existingDeadlines: Array<{ type: number; name: string; dueDate: string }>,
): string | null {
  if (!dueDateValue) return 'Vui lòng chọn hạn chót.'
  const candidateMs = Date.parse(dueDateValue)
  if (Number.isNaN(candidateMs)) {
    return 'Thời hạn không hợp lệ.'
  }

  const candidateStage = DEADLINE_STAGE_ORDER[type]
  if (!candidateStage) return null

  for (const dl of existingDeadlines) {
    const otherStage = DEADLINE_STAGE_ORDER[dl.type]
    if (!otherStage) continue
    const otherMs = Date.parse(dl.dueDate)
    if (Number.isNaN(otherMs)) continue

    if (candidateStage < otherStage && candidateMs > otherMs) {
      const currName = DEADLINE_STAGE_NAMES[type] ?? 'Mốc hiện tại'
      const otherName = DEADLINE_STAGE_NAMES[dl.type] ?? dl.name
      return `${currName} phải trước hoặc bằng mốc ${otherName} (${new Date(otherMs).toLocaleDateString('vi-VN')}).`
    }
    if (candidateStage > otherStage && candidateMs < otherMs) {
      const currName = DEADLINE_STAGE_NAMES[type] ?? 'Mốc hiện tại'
      const otherName = DEADLINE_STAGE_NAMES[dl.type] ?? dl.name
      return `${currName} phải sau hoặc bằng mốc ${otherName} (${new Date(otherMs).toLocaleDateString('vi-VN')}).`
    }
  }

  return null
}

export function validateNumberRange(
  value: number | string,
  label: string,
  min: number,
  max: number,
): string | null {
  if (value === '' || value === null || value === undefined) {
    return `Vui lòng nhập ${label.toLowerCase()}.`
  }
  const num = typeof value === 'number' ? value : Number(value)
  if (Number.isNaN(num)) {
    return `${label} phải là một giá trị số hợp lệ.`
  }
  if (num < min || num > max) {
    return `${label} phải nằm trong khoảng từ ${min} đến ${max}.`
  }
  return null
}

export function validateFile(
  file: File | null | undefined,
  options: {
    required?: boolean
    label?: string
    allowedExtensions: string[]
    allowedMimeTypes?: string[]
    maxBytes: number
  },
): string | null {
  const {
    required = false,
    label = 'Tệp tải lên',
    allowedExtensions,
    allowedMimeTypes,
    maxBytes,
  } = options

  if (!file) {
    return required ? `Vui lòng chọn ${label.toLowerCase()}.` : null
  }

  const normalizedExts = allowedExtensions.map((e) =>
    e.startsWith('.') ? e.toLowerCase() : `.${e.toLowerCase()}`,
  )
  const ext = file.name.includes('.')
    ? `.${file.name.split('.').pop()?.toLowerCase() ?? ''}`
    : ''

  const validExt = normalizedExts.includes(ext)
  const validMime =
    !allowedMimeTypes ||
    !file.type ||
    allowedMimeTypes.map((m) => m.toLowerCase()).includes(file.type.toLowerCase())

  if (!validExt || !validMime) {
    return `${label} chỉ hỗ trợ định dạng ${normalizedExts.join(', ').toUpperCase()}.`
  }

  if (file.size <= 0) {
    return `${label} bị rỗng hoặc không đọc được.`
  }

  if (file.size > maxBytes) {
    const maxMb = Math.round((maxBytes / (1024 * 1024)) * 10) / 10
    return `${label} vượt quá giới hạn tối đa ${maxMb}MB.`
  }

  return null
}

export function validateCommaSeparatedKeywords(
  value: string,
  maxLength = BE_LIMITS.PAPER_KEYWORDS_MAX,
): string | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  if (trimmed.length > maxLength) {
    return `Danh sách từ khóa không được vượt quá ${maxLength} ký tự.`
  }
  const parts = trimmed.split(',')
  if (parts.some((p) => p.trim().length === 0)) {
    return 'Các từ khóa cần ngăn cách bằng dấu phẩy và không để dấu phẩy thừa.'
  }
  if (parts.some((p) => p.trim().length > 100)) {
    return 'Mỗi từ khóa riêng lẻ không nên vượt quá 100 ký tự.'
  }
  return null
}

function toCamelCaseKey(rawKey: string): string {
  const stripped = rawKey.replace(/^\$\./, '').trim()
  if (!stripped) return ''
  const lastSegment = stripped.includes('.') ? stripped.split('.').pop() ?? stripped : stripped
  return lastSegment.charAt(0).toLowerCase() + lastSegment.slice(1)
}

export function mapServerValidationErrors(error: unknown): Record<string, string> {
  const result: Record<string, string> = {}

  if (!error || typeof error !== 'object' || !('response' in error)) {
    return result
  }

  const response = (error as { response?: unknown }).response
  if (!response || typeof response !== 'object' || !('data' in response)) {
    return result
  }

  const body = (response as { data?: unknown }).data
  if (!body || typeof body !== 'object' || !('errors' in body)) {
    return result
  }

  const errors = (body as { errors?: unknown }).errors
  if (!errors || typeof errors !== 'object' || Array.isArray(errors)) {
    return result
  }

  for (const [rawKey, val] of Object.entries(errors as Record<string, unknown>)) {
    const key = toCamelCaseKey(rawKey)
    if (!key || key === 'dto' || key === '$') continue

    if (Array.isArray(val)) {
      const firstMsg = val.find((item) => typeof item === 'string' && item.trim())
      if (typeof firstMsg === 'string') {
        result[key] = firstMsg.trim()
      }
    } else if (typeof val === 'string' && val.trim()) {
      result[key] = val.trim()
    }
  }

  return result
}

export function focusFirstErrorField(
  errors: Record<string, string | null | undefined>,
  orderedFieldIds: Array<{ field: string; id: string }>,
): void {
  for (const item of orderedFieldIds) {
    if (errors[item.field]) {
      const el = document.getElementById(item.id)
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' })
        if (typeof el.focus === 'function') {
          el.focus({ preventScroll: true })
        }
        break
      }
    }
  }
}

export function hasAnyError(
  errors: Record<string, string | null | undefined>,
): boolean {
  return Object.values(errors).some((msg) => Boolean(msg))
}
