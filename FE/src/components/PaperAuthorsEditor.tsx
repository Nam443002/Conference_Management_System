import React from 'react'
import { Plus, Trash2, Users } from 'lucide-react'
import { FieldError } from './ui/FieldError'
import { BE_LIMITS, validateEmail, validateLength, validateRequired } from '../utils/validation'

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

interface PaperAuthorsEditorProps {
  idPrefix: string
  authors: PaperAuthorDraft[]
  errors: PaperAuthorRowError[]
  onChange: (next: PaperAuthorDraft[]) => void
  onErrorsChange?: (next: PaperAuthorRowError[]) => void
}

export const PaperAuthorsEditor: React.FC<PaperAuthorsEditorProps> = ({
  idPrefix,
  authors,
  errors,
  onChange,
  onErrorsChange,
}) => {
  const handleAddAuthor = () => {
    onChange([
      ...authors,
      {
        fullName: '',
        email: '',
        organization: '',
        country: 'Vietnam',
        isCorresponding: authors.length === 0,
      },
    ])
    onErrorsChange?.([...errors, {}])
  }

  const handleRemoveAuthor = (index: number) => {
    if (authors.length <= 1) return
    const next = authors.filter((_, i) => i !== index)
    if (!next.some((a) => a.isCorresponding) && next.length > 0) {
      next[0] = { ...next[0], isCorresponding: true }
    }
    onChange(next)
    onErrorsChange?.(errors.filter((_, i) => i !== index))
  }

  const handleFieldChange = (
    index: number,
    field: 'fullName' | 'email' | 'organization',
    value: string,
  ) => {
    const next = authors.map((a, i) => (i === index ? { ...a, [field]: value } : a))
    onChange(next)

    if (onErrorsChange && errors[index]?.[field]) {
      const updatedErr = validateAuthorRows([next[index]])[0]
      onErrorsChange(
        errors.map((err, i) => (i === index ? { ...err, [field]: updatedErr[field] } : err)),
      )
    }
  }

  const handleSelectCorresponding = (index: number) => {
    onChange(authors.map((a, i) => ({ ...a, isCorresponding: i === index })))
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="auth-form-label flex items-center gap-1.5">
          <Users size={14} className="icon-primary" aria-hidden="true" />
          <span>Danh sách Tác giả &amp; Đồng tác giả *</span>
        </span>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={handleAddAuthor}
        >
          <Plus size={13} aria-hidden="true" />
          <span>Thêm đồng tác giả</span>
        </button>
      </div>

      <div className="space-y-2.5">
        {authors.map((author, index) => {
          const rowErr = errors[index] ?? {}
          return (
            <div key={index} className="coauthor-card">
              <div className="coauthor-card-header">
                <label className="coauthor-radio-label">
                  <input
                    type="radio"
                    name={`${idPrefix}-corresponding`}
                    checked={author.isCorresponding}
                    onChange={() => handleSelectCorresponding(index)}
                  />
                  <span>
                    {index === 0 ? 'Tác giả #1' : `Đồng tác giả #${index + 1}`}
                    {author.isCorresponding ? ' (Liên hệ chính)' : ' (Đặt làm liên hệ)'}
                  </span>
                </label>

                {authors.length > 1 && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm btn-danger-outline"
                    aria-label={`Xóa tác giả thứ ${index + 1}`}
                    onClick={() => handleRemoveAuthor(index)}
                  >
                    <Trash2 size={12} aria-hidden="true" />
                    <span>Xóa</span>
                  </button>
                )}
              </div>

              <div className="coauthor-fields-grid">
                <div>
                  <label className="auth-form-label text-xs" htmlFor={`${idPrefix}-author-name-${index}`}>
                    Họ tên *
                  </label>
                  <input
                    id={`${idPrefix}-author-name-${index}`}
                    type="text"
                    required
                    maxLength={BE_LIMITS.FULL_NAME_MAX}
                    placeholder="VD: TS. Nguyễn Văn A"
                    aria-invalid={Boolean(rowErr.fullName)}
                    aria-describedby={rowErr.fullName ? `${idPrefix}-author-name-err-${index}` : undefined}
                    className={`enterprise-input w-full p-2 mt-1 ${rowErr.fullName ? 'input-invalid' : ''}`.trim()}
                    value={author.fullName}
                    onChange={(e) => handleFieldChange(index, 'fullName', e.target.value)}
                  />
                  <FieldError id={`${idPrefix}-author-name-err-${index}`} error={rowErr.fullName} />
                </div>

                <div>
                  <label className="auth-form-label text-xs" htmlFor={`${idPrefix}-author-email-${index}`}>
                    Email *
                  </label>
                  <input
                    id={`${idPrefix}-author-email-${index}`}
                    type="email"
                    required
                    maxLength={BE_LIMITS.EMAIL_MAX}
                    placeholder="name@university.edu.vn"
                    aria-invalid={Boolean(rowErr.email)}
                    aria-describedby={rowErr.email ? `${idPrefix}-author-email-err-${index}` : undefined}
                    className={`enterprise-input w-full p-2 mt-1 ${rowErr.email ? 'input-invalid' : ''}`.trim()}
                    value={author.email}
                    onChange={(e) => handleFieldChange(index, 'email', e.target.value)}
                  />
                  <FieldError id={`${idPrefix}-author-email-err-${index}`} error={rowErr.email} />
                </div>

                <div className="coauthor-org-col">
                  <label className="auth-form-label text-xs" htmlFor={`${idPrefix}-author-org-${index}`}>
                    Đơn vị công tác
                  </label>
                  <input
                    id={`${idPrefix}-author-org-${index}`}
                    type="text"
                    maxLength={BE_LIMITS.ORGANIZATION_MAX}
                    placeholder="VD: Trường ĐH Xây dựng Hà Nội"
                    aria-invalid={Boolean(rowErr.organization)}
                    aria-describedby={rowErr.organization ? `${idPrefix}-author-org-err-${index}` : undefined}
                    className={`enterprise-input w-full p-2 mt-1 ${rowErr.organization ? 'input-invalid' : ''}`.trim()}
                    value={author.organization}
                    onChange={(e) => handleFieldChange(index, 'organization', e.target.value)}
                  />
                  <FieldError id={`${idPrefix}-author-org-err-${index}`} error={rowErr.organization} />
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
