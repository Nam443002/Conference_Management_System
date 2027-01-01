import React, { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { FieldError } from './ui/FieldError'
import type { ConferenceDto, CreateConferencePayload } from '../api/conferencesApi'
import { getApiErrorMessage } from '../types/apiResponse'
import { useToast } from './ui/ToastProvider'
import {
  BE_LIMITS,
  focusFirstErrorField,
  hasAnyError,
  mapServerValidationErrors,
  validateAcronym,
  validateDateOrder,
  validateLength,
  validateRequired,
} from '../utils/validation'

type ConferenceFormErrors = {
  title?: string | null
  acronym?: string | null
  startDate?: string | null
  endDate?: string | null
  theme?: string | null
  location?: string | null
  description?: string | null
  reviewCriteria?: string | null
}

function toDatetimeLocalValue(iso?: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

interface ConferenceFormModalProps {
  isOpen: boolean
  mode: 'create' | 'edit'
  initialConference?: ConferenceDto | null
  existingAcronyms?: { id: string; acronym: string }[]
  onClose: () => void
  onSubmit: (payload: CreateConferencePayload) => Promise<void>
}

export const ConferenceFormModal: React.FC<ConferenceFormModalProps> = ({
  isOpen,
  mode,
  initialConference,
  existingAcronyms = [],
  onClose,
  onSubmit,
}) => {
  const toast = useToast()

  const [title, setTitle] = useState('')
  const [acronym, setAcronym] = useState('')
  const [description, setDescription] = useState('')
  const [theme, setTheme] = useState('')
  const [location, setLocation] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [reviewCriteria, setReviewCriteria] = useState('')
  const [formErrors, setFormErrors] = useState<ConferenceFormErrors>({})
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    if (mode === 'edit' && initialConference) {
      setTitle(initialConference.title)
      setAcronym(initialConference.acronym)
      setDescription(initialConference.description)
      setTheme(initialConference.theme ?? '')
      setLocation(initialConference.location ?? '')
      setStartDate(toDatetimeLocalValue(initialConference.startDate))
      setEndDate(toDatetimeLocalValue(initialConference.endDate))
      setReviewCriteria(initialConference.reviewCriteria ?? '')
    } else {
      setTitle('')
      setAcronym('')
      setDescription('')
      setTheme('')
      setLocation('')
      setStartDate('')
      setEndDate('')
      setReviewCriteria('')
    }
    setFormErrors({})
  }, [initialConference, isOpen, mode])

  if (!isOpen) return null

  const validateField = (
    field: keyof ConferenceFormErrors,
    overrideVal?: string,
  ): string | null => {
    switch (field) {
      case 'title': {
        const val = overrideVal ?? title
        return (
          validateRequired(val, 'tên hội thảo') ??
          validateLength(val, 'Tên hội thảo', { max: BE_LIMITS.CONFERENCE_TITLE_MAX })
        )
      }
      case 'acronym': {
        const val = overrideVal ?? acronym
        const baseErr = validateAcronym(val)
        if (baseErr) return baseErr
        const normalized = val.trim().toUpperCase()
        if (
          existingAcronyms.some(
            (c) => c.id !== initialConference?.id && c.acronym.toUpperCase() === normalized,
          )
        ) {
          return `Tên viết tắt (Acronym) "${val.trim()}" đã tồn tại trong danh sách hội thảo.`
        }
        return null
      }
      case 'startDate':
        return validateRequired(overrideVal ?? startDate, 'ngày bắt đầu')
      case 'endDate': {
        const endVal = overrideVal ?? endDate
        return (
          validateRequired(endVal, 'ngày kết thúc') ??
          validateDateOrder(startDate, endVal, {
            startLabel: 'Ngày bắt đầu',
            endLabel: 'Ngày kết thúc',
          })
        )
      }
      case 'theme':
        return validateLength(overrideVal ?? theme, 'Chủ đề chính', {
          max: BE_LIMITS.CONFERENCE_THEME_MAX,
        })
      case 'location':
        return validateLength(overrideVal ?? location, 'Địa điểm', {
          max: BE_LIMITS.CONFERENCE_LOCATION_MAX,
        })
      case 'description': {
        const val = overrideVal ?? description
        return (
          validateRequired(val, 'mô tả hội thảo') ??
          validateLength(val, 'Mô tả hội thảo', { max: BE_LIMITS.CONFERENCE_DESCRIPTION_MAX })
        )
      }
      case 'reviewCriteria':
        return validateLength(overrideVal ?? reviewCriteria, 'Tiêu chí phản biện', {
          max: BE_LIMITS.CONFERENCE_CRITERIA_MAX,
        })
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const nextErrors: ConferenceFormErrors = {
      title: validateField('title'),
      acronym: validateField('acronym'),
      startDate: validateField('startDate'),
      endDate: validateField('endDate'),
      theme: validateField('theme'),
      location: validateField('location'),
      description: validateField('description'),
      reviewCriteria: validateField('reviewCriteria'),
    }
    setFormErrors(nextErrors)
    if (hasAnyError(nextErrors)) {
      focusFirstErrorField(nextErrors, [
        { field: 'title', id: 'conf-modal-title' },
        { field: 'acronym', id: 'conf-modal-acronym' },
        { field: 'startDate', id: 'conf-modal-start-date' },
        { field: 'endDate', id: 'conf-modal-end-date' },
        { field: 'theme', id: 'conf-modal-theme' },
        { field: 'location', id: 'conf-modal-location' },
        { field: 'description', id: 'conf-modal-description' },
        { field: 'reviewCriteria', id: 'conf-modal-criteria' },
      ])
      return
    }

    setSubmitting(true)
    try {
      await onSubmit({
        title: title.trim(),
        acronym: acronym.trim(),
        description: description.trim(),
        theme: theme.trim() || undefined,
        location: location.trim() || undefined,
        startDate: new Date(startDate).toISOString(),
        endDate: new Date(endDate).toISOString(),
        reviewCriteria: reviewCriteria.trim() || undefined,
      })
      onClose()
    } catch (err) {
      const serverErrors = mapServerValidationErrors(err)
      if (Object.keys(serverErrors).length > 0) {
        setFormErrors((prev) => ({ ...prev, ...serverErrors }))
      }
      toast.error(getApiErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  const modalTitle =
    mode === 'edit' ? `Chỉnh sửa hội thảo ${initialConference?.acronym ?? ''}` : 'Tạo hội thảo khoa học mới'

  return (
    <div className="ui-dialog-overlay" onClick={() => !submitting && onClose()}>
      <div
        className="ui-dialog-panel"
        style={{ maxWidth: '640px', maxHeight: '90vh', overflowY: 'auto' }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={modalTitle}
      >
        <div className="ui-dialog-header">
          <h3 className="ui-dialog-title">{modalTitle}</h3>
          <button
            type="button"
            className="ui-dialog-close"
            onClick={onClose}
            disabled={submitting}
            aria-label="Đóng hộp thoại"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="settings-form-grid">
            <div>
              <label className="auth-form-label" htmlFor="conf-modal-title">
                Tên hội thảo *
              </label>
              <input
                id="conf-modal-title"
                type="text"
                required
                maxLength={BE_LIMITS.CONFERENCE_TITLE_MAX}
                aria-invalid={Boolean(formErrors.title)}
                aria-describedby={formErrors.title ? 'conf-modal-title-error' : undefined}
                className={`enterprise-input w-full p-2.5 mt-1 ${formErrors.title ? 'input-invalid' : ''}`.trim()}
                value={title}
                onChange={(e) => {
                  const val = e.target.value
                  setTitle(val)
                  if (formErrors.title) {
                    setFormErrors((prev) => ({ ...prev, title: validateField('title', val) }))
                  }
                }}
                onBlur={() =>
                  setFormErrors((prev) => ({ ...prev, title: validateField('title') }))
                }
                placeholder="VD: International Conference on AI 2026"
              />
              <FieldError id="conf-modal-title-error" error={formErrors.title} />
            </div>

            <div>
              <label className="auth-form-label" htmlFor="conf-modal-acronym">
                Tên viết tắt (Acronym) *
              </label>
              <input
                id="conf-modal-acronym"
                type="text"
                required
                maxLength={BE_LIMITS.CONFERENCE_ACRONYM_MAX}
                aria-invalid={Boolean(formErrors.acronym)}
                aria-describedby={formErrors.acronym ? 'conf-modal-acronym-error' : undefined}
                className={`enterprise-input w-full p-2.5 mt-1 font-mono-code ${formErrors.acronym ? 'input-invalid' : ''}`.trim()}
                value={acronym}
                onChange={(e) => {
                  const val = e.target.value
                  setAcronym(val)
                  if (formErrors.acronym) {
                    setFormErrors((prev) => ({ ...prev, acronym: validateField('acronym', val) }))
                  }
                }}
                onBlur={() =>
                  setFormErrors((prev) => ({ ...prev, acronym: validateField('acronym') }))
                }
                placeholder="VD: ICAI2026"
              />
              <FieldError id="conf-modal-acronym-error" error={formErrors.acronym} />
            </div>

            <div>
              <label className="auth-form-label" htmlFor="conf-modal-start-date">
                Ngày bắt đầu *
              </label>
              <input
                id="conf-modal-start-date"
                type="datetime-local"
                required
                aria-invalid={Boolean(formErrors.startDate)}
                aria-describedby={formErrors.startDate ? 'conf-modal-start-error' : undefined}
                className={`enterprise-input w-full p-2.5 mt-1 ${formErrors.startDate ? 'input-invalid' : ''}`.trim()}
                value={startDate}
                onChange={(e) => {
                  const val = e.target.value
                  setStartDate(val)
                  setFormErrors((prev) => ({
                    ...prev,
                    startDate: prev.startDate ? validateField('startDate', val) : prev.startDate,
                    endDate:
                      prev.endDate || endDate
                        ? validateDateOrder(val, endDate, {
                            startLabel: 'Ngày bắt đầu',
                            endLabel: 'Ngày kết thúc',
                          })
                        : prev.endDate,
                  }))
                }}
                onBlur={() =>
                  setFormErrors((prev) => ({ ...prev, startDate: validateField('startDate') }))
                }
              />
              <FieldError id="conf-modal-start-error" error={formErrors.startDate} />
            </div>

            <div>
              <label className="auth-form-label" htmlFor="conf-modal-end-date">
                Ngày kết thúc *
              </label>
              <input
                id="conf-modal-end-date"
                type="datetime-local"
                required
                aria-invalid={Boolean(formErrors.endDate)}
                aria-describedby={formErrors.endDate ? 'conf-modal-end-error' : undefined}
                className={`enterprise-input w-full p-2.5 mt-1 ${formErrors.endDate ? 'input-invalid' : ''}`.trim()}
                value={endDate}
                onChange={(e) => {
                  const val = e.target.value
                  setEndDate(val)
                  if (formErrors.endDate || (startDate && val)) {
                    setFormErrors((prev) => ({ ...prev, endDate: validateField('endDate', val) }))
                  }
                }}
                onBlur={() =>
                  setFormErrors((prev) => ({ ...prev, endDate: validateField('endDate') }))
                }
              />
              <FieldError id="conf-modal-end-error" error={formErrors.endDate} />
            </div>

            <div>
              <label className="auth-form-label" htmlFor="conf-modal-theme">
                Chủ đề chính (Theme)
              </label>
              <input
                id="conf-modal-theme"
                type="text"
                maxLength={BE_LIMITS.CONFERENCE_THEME_MAX}
                aria-invalid={Boolean(formErrors.theme)}
                aria-describedby={formErrors.theme ? 'conf-modal-theme-error' : undefined}
                className={`enterprise-input w-full p-2.5 mt-1 ${formErrors.theme ? 'input-invalid' : ''}`.trim()}
                value={theme}
                onChange={(e) => {
                  const val = e.target.value
                  setTheme(val)
                  if (formErrors.theme) {
                    setFormErrors((prev) => ({ ...prev, theme: validateField('theme', val) }))
                  }
                }}
                onBlur={() =>
                  setFormErrors((prev) => ({ ...prev, theme: validateField('theme') }))
                }
              />
              <FieldError id="conf-modal-theme-error" error={formErrors.theme} />
            </div>

            <div>
              <label className="auth-form-label" htmlFor="conf-modal-location">
                Địa điểm
              </label>
              <input
                id="conf-modal-location"
                type="text"
                maxLength={BE_LIMITS.CONFERENCE_LOCATION_MAX}
                aria-invalid={Boolean(formErrors.location)}
                aria-describedby={formErrors.location ? 'conf-modal-location-error' : undefined}
                className={`enterprise-input w-full p-2.5 mt-1 ${formErrors.location ? 'input-invalid' : ''}`.trim()}
                value={location}
                onChange={(e) => {
                  const val = e.target.value
                  setLocation(val)
                  if (formErrors.location) {
                    setFormErrors((prev) => ({ ...prev, location: validateField('location', val) }))
                  }
                }}
                onBlur={() =>
                  setFormErrors((prev) => ({ ...prev, location: validateField('location') }))
                }
                placeholder="VD: Hà Nội, Việt Nam"
              />
              <FieldError id="conf-modal-location-error" error={formErrors.location} />
            </div>
          </div>

          <div>
            <label className="auth-form-label" htmlFor="conf-modal-description">
              Mô tả hội thảo *
            </label>
            <textarea
              id="conf-modal-description"
              required
              rows={3}
              maxLength={BE_LIMITS.CONFERENCE_DESCRIPTION_MAX}
              aria-invalid={Boolean(formErrors.description)}
              aria-describedby={formErrors.description ? 'conf-modal-description-error' : undefined}
              className={`enterprise-input w-full p-2.5 mt-1 ${formErrors.description ? 'input-invalid' : ''}`.trim()}
              value={description}
              onChange={(e) => {
                const val = e.target.value
                setDescription(val)
                if (formErrors.description) {
                  setFormErrors((prev) => ({
                    ...prev,
                    description: validateField('description', val),
                  }))
                }
              }}
              onBlur={() =>
                setFormErrors((prev) => ({ ...prev, description: validateField('description') }))
              }
            />
            <FieldError id="conf-modal-description-error" error={formErrors.description} />
          </div>

          <div>
            <label className="auth-form-label" htmlFor="conf-modal-criteria">
              Tiêu chí phản biện
            </label>
            <textarea
              id="conf-modal-criteria"
              rows={3}
              maxLength={BE_LIMITS.CONFERENCE_CRITERIA_MAX}
              aria-invalid={Boolean(formErrors.reviewCriteria)}
              aria-describedby={formErrors.reviewCriteria ? 'conf-modal-criteria-error' : undefined}
              className={`enterprise-input w-full p-2.5 mt-1 ${formErrors.reviewCriteria ? 'input-invalid' : ''}`.trim()}
              value={reviewCriteria}
              onChange={(e) => {
                const val = e.target.value
                setReviewCriteria(val)
                if (formErrors.reviewCriteria) {
                  setFormErrors((prev) => ({
                    ...prev,
                    reviewCriteria: validateField('reviewCriteria', val),
                  }))
                }
              }}
              onBlur={() =>
                setFormErrors((prev) => ({
                  ...prev,
                  reviewCriteria: validateField('reviewCriteria'),
                }))
              }
              placeholder="Nhập các tiêu chí chấm điểm phản biện..."
            />
            <FieldError id="conf-modal-criteria-error" error={formErrors.reviewCriteria} />
          </div>

          <div className="ui-dialog-actions">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={submitting}
              onClick={onClose}
            >
              Hủy
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting
                ? mode === 'edit'
                  ? 'Đang lưu...'
                  : 'Đang tạo...'
                : mode === 'edit'
                  ? 'Lưu thay đổi'
                  : 'Tạo hội thảo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
