import { BE_LIMITS, validateEmail, validateLength, validateRequired } from './validation'

export interface PaperAuthorDraft {
  fullName: string
  email: string
  organization: string
  country: string
  isCorresponding: boolean
}

export interface PaperAuthorRowError {
  fullName?: string | null
  email?: string | null
  organization?: string | null
}

export function validateAuthorRows(authors: PaperAuthorDraft[]): PaperAuthorRowError[] {
  return authors.map((a) => ({
    fullName:
      validateRequired(a.fullName, 'họ tên tác giả') ??
      validateLength(a.fullName, 'Họ tên tác giả', { max: BE_LIMITS.FULL_NAME_MAX }),
    email: validateEmail(a.email, 'Email tác giả'),
    organization: validateLength(a.organization, 'Đơn vị công tác', {
      max: BE_LIMITS.ORGANIZATION_MAX,
    }),
  }))
}

export function hasAuthorRowErrors(errors: PaperAuthorRowError[]): boolean {
  return errors.some((e) => Boolean(e.fullName || e.email || e.organization))
}
