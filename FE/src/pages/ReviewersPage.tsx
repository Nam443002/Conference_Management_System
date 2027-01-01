import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CheckCircle2,
  ClipboardCheck,
  Search,
  Users,
  X,
  XCircle,
} from 'lucide-react'
import {
  reviewsApi,
  type ReviewAssignmentDto,
  type ReviewerCandidateDto,
} from '../api/reviewsApi'
import type { DecisionTypeCode, ReviewAssignmentStatusCode } from '../api/papersApi'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../components/ui/ToastProvider'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { InputDialog } from '../components/ui/InputDialog'
import { ErrorStateBlock } from '../components/ui/ErrorStateBlock'
import { TableSkeleton } from '../components/ui/LoadingSkeleton'
import { FieldError } from '../components/ui/FieldError'
import { EmptyContentCard } from '../components/EmptyContentCard'
import { getDeadlineDisplayStatus } from '../utils/deadlineHelper'
import { getApiErrorMessage } from '../types/apiResponse'
import {
  BE_LIMITS,
  focusFirstErrorField,
  hasAnyError,
  mapServerValidationErrors,
  validateLength,
  validateNumberRange,
  validateRequired,
} from '../utils/validation'

type ReviewFormErrors = {
  score?: string | null
  evaluationSummary?: string | null
  strengths?: string | null
  weaknesses?: string | null
  detailedComments?: string | null
  confidentialComments?: string | null
}

function getAssignmentStatusBadge(status: ReviewAssignmentStatusCode) {
  switch (status) {
    case 1:
      return <span className="badge badge-amber">Chờ phản hồi</span>
    case 2:
      return <span className="badge badge-blue">Đã nhận lời</span>
    case 3:
      return <span className="badge badge-red">Đã từ chối</span>
    case 4:
      return <span className="badge badge-green">Đã hoàn tất</span>
    default:
      return <span className="badge badge-gray">Không rõ</span>
  }
}

export const ReviewersPage: React.FC = () => {
  const { user } = useAuth()
  const toast = useToast()

  const userRoles = user?.roles ?? []
  const isManager =
    userRoles.includes('Administrator') || userRoles.includes('Organizer')
  const isReviewer = userRoles.includes('Reviewer')

  const [candidates, setCandidates] = useState<ReviewerCandidateDto[]>([])
  const [assignments, setAssignments] = useState<ReviewAssignmentDto[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [candidatesError, setCandidatesError] = useState<string | null>(null)
  const [assignmentsError, setAssignmentsError] = useState<string | null>(null)
  const requestSeqRef = useRef(0)

  const [declineTarget, setDeclineTarget] = useState<ReviewAssignmentDto | null>(null)
  const [reviewTarget, setReviewTarget] = useState<ReviewAssignmentDto | null>(null)

  const [score, setScore] = useState(8)
  const [recommendation, setRecommendation] = useState<DecisionTypeCode>(1)
  const [evaluationSummary, setEvaluationSummary] = useState('')
  const [strengths, setStrengths] = useState('')
  const [weaknesses, setWeaknesses] = useState('')
  const [detailedComments, setDetailedComments] = useState('')
  const [confidentialComments, setConfidentialComments] = useState('')
  const [reviewErrors, setReviewErrors] = useState<ReviewFormErrors>({})
  const [submittingReview, setSubmittingReview] = useState(false)
  const [pendingSubmitReviewConfirm, setPendingSubmitReviewConfirm] = useState(false)

  const loadData = useCallback(async () => {
    const seq = ++requestSeqRef.current
    const [candRes, assignRes] = await Promise.allSettled([
      isManager
        ? reviewsApi.getReviewerCandidates()
        : Promise.resolve<ReviewerCandidateDto[]>([]),
      reviewsApi.getAssignments({ mineOnly: !isManager && isReviewer }),
    ])

    if (seq !== requestSeqRef.current) return

    let firstError: string | null = null

    if (isManager) {
      if (candRes.status === 'fulfilled') {
        setCandidates(candRes.value)
        setCandidatesError(null)
      } else {
        const msg = getApiErrorMessage(candRes.reason)
        setCandidatesError(msg)
        firstError = firstError ?? msg
      }
    }

    if (assignRes.status === 'fulfilled') {
      setAssignments(assignRes.value)
      setAssignmentsError(null)
    } else {
      const msg = getApiErrorMessage(assignRes.reason)
      setAssignmentsError(msg)
      firstError = firstError ?? msg
    }

    setLoading(false)

    if (firstError) {
      toast.error(firstError)
    }
  }, [isManager, isReviewer, toast])

  const handleRetry = () => {
    setLoading(true)
    setCandidatesError(null)
    setAssignmentsError(null)
    void loadData()
  }

  useEffect(() => {
    let active = true
    void Promise.resolve().then(() => {
      if (active) void loadData()
    })
    return () => {
      active = false
    }
  }, [loadData])

  const filteredCandidates = candidates.filter((c) => {
    const q = search.trim().toLowerCase()
    return (
      !q ||
      c.fullName.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      c.organization.toLowerCase().includes(q) ||
      (c.researchFields?.toLowerCase().includes(q) ?? false)
    )
  })

  const openReviewModal = (a: ReviewAssignmentDto) => {
    setReviewTarget(a)
    setScore(a.review?.score ?? 8)
    setRecommendation(a.review?.recommendation ?? 1)
    setEvaluationSummary(a.review?.evaluationSummary ?? '')
    setStrengths(a.review?.strengths ?? '')
    setWeaknesses(a.review?.weaknesses ?? '')
    setDetailedComments(a.review?.detailedComments ?? '')
    setConfidentialComments(a.review?.confidentialCommentsToChair ?? '')
    setReviewErrors({})
  }

  const validateReviewField = (
    field: keyof ReviewFormErrors,
    overrideVal?: string | number,
  ): string | null => {
    switch (field) {
      case 'score':
        return validateNumberRange(
          typeof overrideVal === 'number' ? overrideVal : score,
          'Điểm tổng quan',
          BE_LIMITS.REVIEW_SCORE_MIN,
          BE_LIMITS.REVIEW_SCORE_MAX,
        )
      case 'evaluationSummary': {
        const val = typeof overrideVal === 'string' ? overrideVal : evaluationSummary
        return (
          validateRequired(val, 'tóm tắt đánh giá') ??
          validateLength(val, 'Tóm tắt đánh giá', { max: BE_LIMITS.REVIEW_SUMMARY_MAX })
        )
      }
      case 'strengths':
        return validateLength(
          typeof overrideVal === 'string' ? overrideVal : strengths,
          'Điểm mạnh',
          { max: BE_LIMITS.REVIEW_STRENGTHS_MAX },
        )
      case 'weaknesses':
        return validateLength(
          typeof overrideVal === 'string' ? overrideVal : weaknesses,
          'Điểm yếu / Hạn chế',
          { max: BE_LIMITS.REVIEW_WEAKNESSES_MAX },
        )
      case 'detailedComments':
        return validateLength(
          typeof overrideVal === 'string' ? overrideVal : detailedComments,
          'Góp ý chi tiết gửi tác giả',
          { max: BE_LIMITS.REVIEW_DETAILED_COMMENTS_MAX },
        )
      case 'confidentialComments':
        return validateLength(
          typeof overrideVal === 'string' ? overrideVal : confidentialComments,
          'Nhận xét mật gửi Ban tổ chức',
          { max: BE_LIMITS.REVIEW_CONFIDENTIAL_MAX },
        )
    }
  }

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!reviewTarget) return

    const nextErrors: ReviewFormErrors = {
      score: validateReviewField('score'),
      evaluationSummary: validateReviewField('evaluationSummary'),
      strengths: validateReviewField('strengths'),
      weaknesses: validateReviewField('weaknesses'),
      detailedComments: validateReviewField('detailedComments'),
      confidentialComments: validateReviewField('confidentialComments'),
    }
    setReviewErrors(nextErrors)
    if (hasAnyError(nextErrors)) {
      focusFirstErrorField(nextErrors, [
        { field: 'score', id: 'rev-score-input' },
        { field: 'evaluationSummary', id: 'rev-summary-input' },
        { field: 'strengths', id: 'rev-strengths-input' },
        { field: 'weaknesses', id: 'rev-weaknesses-input' },
        { field: 'detailedComments', id: 'rev-detailed-input' },
        { field: 'confidentialComments', id: 'rev-confidential-input' },
      ])
      return
    }

    setPendingSubmitReviewConfirm(true)
  }

  const executeSubmitReview = async () => {
    if (!reviewTarget) return
    setSubmittingReview(true)
    try {
      await reviewsApi.submitReview(reviewTarget.id, {
        score,
        recommendation,
        evaluationSummary: evaluationSummary.trim(),
        strengths: strengths.trim() || undefined,
        weaknesses: weaknesses.trim() || undefined,
        detailedComments: detailedComments.trim() || undefined,
        confidentialCommentsToChair: confidentialComments.trim() || undefined,
      })
      toast.success(`Đã nộp đánh giá phản biện cho bài ${reviewTarget.paperCode}.`)
      setPendingSubmitReviewConfirm(false)
      setReviewTarget(null)
      setReviewErrors({})
      await loadData()
    } catch (err) {
      const serverErrors = mapServerValidationErrors(err)
      if (Object.keys(serverErrors).length > 0) {
        setReviewErrors((prev) => ({ ...prev, ...serverErrors }))
      }
      setPendingSubmitReviewConfirm(false)
      toast.error(getApiErrorMessage(err))
    } finally {
      setSubmittingReview(false)
    }
  }

  return (
    <div className="page-container">
      <div className="view-header-bar">
        <div>
          <h1 className="view-title-main">
            {isManager ? 'Hội đồng Phản biện & Phân công' : 'Bài báo được Phân công Phản biện'}
          </h1>
          <p className="view-sub-text">
            {isManager
              ? 'Danh sách phản biện viên đang hoạt động và tình trạng phân công bài báo'
              : 'Xem lời mời phản biện, chấp nhận/từ chối và nộp biểu mẫu đánh giá khoa học'}
          </p>
        </div>
        {isManager && (
          <Link to="/reviewer-requests" className="btn btn-primary">
            <Users size={15} />
            <span>Duyệt yêu cầu Reviewer</span>
          </Link>
        )}
      </div>

      {isManager && (
        <div className="card table-card">
          <div className="filter-bar-single-row">
            <div className="filter-inputs-group">
              <div className="filter-search-box">
                <Search size={14} className="filter-search-icon" aria-hidden="true" />
                <input
                  type="text"
                  className="filter-search-input"
                  aria-label="Tìm kiếm phản biện viên"
                  placeholder="Tìm phản biện viên theo tên, email, chuyên môn..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>
            <span className="filter-results-count tabular-nums">
              {candidatesError ? 'Lỗi tải dữ liệu' : `${filteredCandidates.length} phản biện viên`}
            </span>
          </div>

          {candidatesError ? (
            <ErrorStateBlock compact message={candidatesError} onRetry={handleRetry} />
          ) : loading ? (
            <TableSkeleton rows={4} columns={7} />
          ) : filteredCandidates.length === 0 ? (
            <div className="table-empty-wrap">
              <EmptyContentCard
                title="Chưa có phản biện viên phù hợp"
                subtitle="Thử thay đổi từ khóa tìm kiếm hoặc phê duyệt yêu cầu đăng ký Reviewer mới."
              />
            </div>
          ) : (
            <div className="table-container">
              <table className="custom-table">
                <thead>
                  <tr>
                    <th>HỌ TÊN</th>
                    <th>EMAIL</th>
                    <th>ĐƠN VỊ</th>
                    <th>CHUYÊN MÔN</th>
                    <th className="table-col-numeric">ĐANG CHẤM</th>
                    <th className="table-col-numeric">ĐÃ HOÀN TẤT</th>
                    <th className="table-col-numeric">ĐIỂM TB</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCandidates.map((rev) => (
                    <tr key={rev.userId}>
                      <td className="activity-row-title">
                        {rev.academicTitle ? `${rev.academicTitle} ` : ''}
                        {rev.fullName}
                      </td>
                      <td className="font-mono-code text-xs text-slate-600">{rev.email}</td>
                      <td>{rev.organization}</td>
                      <td className="text-xs text-slate-600">{rev.researchFields || '—'}</td>
                      <td className="table-col-numeric font-semibold">{rev.activeAssignmentsCount}</td>
                      <td className="table-col-numeric">{rev.completedReviewsCount}</td>
                      <td className="table-col-numeric">
                        {rev.averageScoreGiven !== null && rev.averageScoreGiven !== undefined
                          ? `${rev.averageScoreGiven}/10`
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <div className="card table-card">
        <div className="card-header card-header--table">
          <h2 className="card-title">
            <ClipboardCheck size={17} className="icon-primary" aria-hidden="true" />
            <span>
              Danh sách Phân công Phản biện ({assignmentsError ? 'Lỗi' : assignments.length})
            </span>
          </h2>
        </div>

        {assignmentsError ? (
          <ErrorStateBlock compact message={assignmentsError} onRetry={handleRetry} />
        ) : loading ? (
          <TableSkeleton rows={5} columns={isManager ? 8 : 7} />
        ) : assignments.length === 0 ? (
          <div className="table-empty-wrap">
            <EmptyContentCard
              title="Chưa có phân công phản biện"
              subtitle="Các lời mời và bài báo được phân công chấm điểm sẽ hiển thị tại đây."
            />
          </div>
        ) : (
          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>MÃ BÀI</th>
                  <th>TIÊU ĐỀ BÀI BÁO</th>
                  <th>HỘI THẢO</th>
                  {isManager && <th>PHẢN BIỆN VIÊN</th>}
                  <th className="table-col-numeric">HẠN CHÓT</th>
                  <th>TRẠNG THÁI</th>
                  <th className="table-col-numeric">ĐIỂM</th>
                  <th className="table-col-actions">HÀNH ĐỘNG</th>
                </tr>
              </thead>
              <tbody>
                {assignments.map((a) => {
                  const isMine = a.reviewerId === user?.id
                  const dueStatus = getDeadlineDisplayStatus(a.dueDate)
                  const isDuePassed = Boolean(dueStatus?.isPassed)
                  return (
                    <tr key={a.id}>
                      <td>
                        <Link to={`/submissions/${a.paperId}`} className="table-code-link">
                          {a.paperCode}
                        </Link>
                      </td>
                      <td className="activity-row-title" style={{ maxWidth: '280px' }}>{a.paperTitle}</td>
                      <td className="font-mono-code text-xs">{a.conferenceAcronym}</td>
                      {isManager && <td className="text-xs">{a.reviewerName}</td>}
                      <td className="table-col-numeric text-xs text-slate-600">
                        <div>{new Date(a.dueDate).toLocaleDateString('vi-VN')}</div>
                        {dueStatus && a.status !== 3 && a.status !== 4 && (
                          <span className={`badge ${isDuePassed ? 'badge-red' : 'badge-gray'} mt-1`}>
                            {isDuePassed ? 'Đã quá hạn' : dueStatus.summaryText.split(' (')[0]}
                          </span>
                        )}
                      </td>
                      <td>{getAssignmentStatusBadge(a.status)}</td>
                      <td className="table-col-numeric font-semibold">
                        {a.review ? `${a.review.score}/10` : '—'}
                      </td>
                      <td className="table-col-actions">
                        <div className="table-actions-row">
                          {isMine && a.status === 1 && (
                            <>
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={async () => {
                                  try {
                                    await reviewsApi.acceptAssignment(a.id)
                                    toast.success('Đã chấp nhận lời mời phản biện.')
                                    await loadData()
                                  } catch (err) {
                                    toast.error(getApiErrorMessage(err))
                                  }
                                }}
                              >
                                <CheckCircle2 size={13} aria-hidden="true" />
                                <span>Nhận lời</span>
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm btn-danger-outline"
                                onClick={() => setDeclineTarget(a)}
                              >
                                <XCircle size={13} aria-hidden="true" />
                                <span>Từ chối</span>
                              </button>
                            </>
                          )}
                          {isMine && (a.status === 2 || a.status === 4) && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={isDuePassed}
                              title={
                                isDuePassed
                                  ? `Đã quá hạn phản biện (${dueStatus?.formattedDate ?? ''})`
                                  : undefined
                              }
                              onClick={() => openReviewModal(a)}
                            >
                              {isDuePassed
                                ? 'Quá hạn chấm'
                                : a.review
                                  ? 'Sửa đánh giá'
                                  : 'Chấm bài'}
                            </button>
                          )}
                          <Link to={`/submissions/${a.paperId}`} className="btn btn-secondary btn-sm">
                            Xem bài
                          </Link>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <InputDialog
        isOpen={!!declineTarget}
        title={`Từ chối phản biện bài ${declineTarget?.paperCode ?? ''}`}
        label="Lý do từ chối (tùy chọn)"
        placeholder="VD: Trùng lịch công tác hoặc không đúng chuyên môn..."
        confirmLabel="Xác nhận từ chối"
        onConfirm={async (reason) => {
          if (!declineTarget) return
          try {
            await reviewsApi.declineAssignment(declineTarget.id, reason || undefined)
            toast.info('Đã từ chối lời mời phản biện.')
            setDeclineTarget(null)
            await loadData()
          } catch (err) {
            toast.error(getApiErrorMessage(err))
          }
        }}
        onCancel={() => setDeclineTarget(null)}
      />

      {reviewTarget && (
        <div
          className="ui-dialog-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-dialog-title"
          onClick={() => !submittingReview && setReviewTarget(null)}
        >
          <div
            className="ui-dialog-panel"
            style={{ maxWidth: '600px', maxHeight: '90vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="ui-dialog-header">
              <h3 id="review-dialog-title" className="ui-dialog-title">
                Đánh giá phản biện: {reviewTarget.paperCode}
              </h3>
              <button
                type="button"
                className="ui-dialog-close"
                aria-label="Đóng biểu mẫu đánh giá"
                onClick={() => setReviewTarget(null)}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmitReview} noValidate className="space-y-3">
              <div className="settings-form-grid">
                <div>
                  <label className="auth-form-label" htmlFor="rev-score-input">Điểm tổng quan (0 – 10) *</label>
                  <input
                    id="rev-score-input"
                    type="number"
                    min={0}
                    max={10}
                    step={0.5}
                    required
                    aria-invalid={Boolean(reviewErrors.score)}
                    aria-describedby={reviewErrors.score ? 'rev-score-error' : undefined}
                    className={`enterprise-input w-full p-2.5 mt-1 ${reviewErrors.score ? 'input-invalid' : ''}`.trim()}
                    value={score}
                    onChange={(e) => {
                      const val = Number(e.target.value)
                      setScore(val)
                      if (reviewErrors.score) {
                        setReviewErrors((prev) => ({
                          ...prev,
                          score: validateReviewField('score', val),
                        }))
                      }
                    }}
                    onBlur={() =>
                      setReviewErrors((prev) => ({ ...prev, score: validateReviewField('score') }))
                    }
                  />
                  <FieldError id="rev-score-error" error={reviewErrors.score} />
                </div>
                <div>
                  <label className="auth-form-label" htmlFor="rev-rec-select">Khuyến nghị *</label>
                  <select
                    id="rev-rec-select"
                    className="enterprise-select w-full p-2.5 mt-1"
                    value={recommendation}
                    onChange={(e) => setRecommendation(Number(e.target.value) as DecisionTypeCode)}
                  >
                    <option value={1}>Chấp nhận (Accept)</option>
                    <option value={2}>Chỉnh sửa nhỏ (Minor Revision)</option>
                    <option value={3}>Chỉnh sửa lớn (Major Revision)</option>
                    <option value={4}>Từ chối (Reject)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="auth-form-label" htmlFor="rev-summary-input">Tóm tắt đánh giá *</label>
                <textarea
                  id="rev-summary-input"
                  required
                  rows={3}
                  maxLength={BE_LIMITS.REVIEW_SUMMARY_MAX}
                  aria-invalid={Boolean(reviewErrors.evaluationSummary)}
                  aria-describedby={reviewErrors.evaluationSummary ? 'rev-summary-error' : undefined}
                  className={`enterprise-input w-full p-2.5 mt-1 ${reviewErrors.evaluationSummary ? 'input-invalid' : ''}`.trim()}
                  value={evaluationSummary}
                  onChange={(e) => {
                    const val = e.target.value
                    setEvaluationSummary(val)
                    if (reviewErrors.evaluationSummary) {
                      setReviewErrors((prev) => ({
                        ...prev,
                        evaluationSummary: validateReviewField('evaluationSummary', val),
                      }))
                    }
                  }}
                  onBlur={() =>
                    setReviewErrors((prev) => ({
                      ...prev,
                      evaluationSummary: validateReviewField('evaluationSummary'),
                    }))
                  }
                />
                <FieldError id="rev-summary-error" error={reviewErrors.evaluationSummary} />
              </div>

              <div>
                <label className="auth-form-label" htmlFor="rev-strengths-input">Điểm mạnh</label>
                <textarea
                  id="rev-strengths-input"
                  rows={2}
                  maxLength={BE_LIMITS.REVIEW_STRENGTHS_MAX}
                  aria-invalid={Boolean(reviewErrors.strengths)}
                  aria-describedby={reviewErrors.strengths ? 'rev-strengths-error' : undefined}
                  className={`enterprise-input w-full p-2.5 mt-1 ${reviewErrors.strengths ? 'input-invalid' : ''}`.trim()}
                  value={strengths}
                  onChange={(e) => {
                    const val = e.target.value
                    setStrengths(val)
                    if (reviewErrors.strengths) {
                      setReviewErrors((prev) => ({
                        ...prev,
                        strengths: validateReviewField('strengths', val),
                      }))
                    }
                  }}
                />
                <FieldError id="rev-strengths-error" error={reviewErrors.strengths} />
              </div>

              <div>
                <label className="auth-form-label" htmlFor="rev-weaknesses-input">Điểm yếu / Hạn chế</label>
                <textarea
                  id="rev-weaknesses-input"
                  rows={2}
                  maxLength={BE_LIMITS.REVIEW_WEAKNESSES_MAX}
                  aria-invalid={Boolean(reviewErrors.weaknesses)}
                  aria-describedby={reviewErrors.weaknesses ? 'rev-weaknesses-error' : undefined}
                  className={`enterprise-input w-full p-2.5 mt-1 ${reviewErrors.weaknesses ? 'input-invalid' : ''}`.trim()}
                  value={weaknesses}
                  onChange={(e) => {
                    const val = e.target.value
                    setWeaknesses(val)
                    if (reviewErrors.weaknesses) {
                      setReviewErrors((prev) => ({
                        ...prev,
                        weaknesses: validateReviewField('weaknesses', val),
                      }))
                    }
                  }}
                />
                <FieldError id="rev-weaknesses-error" error={reviewErrors.weaknesses} />
              </div>

              <div>
                <label className="auth-form-label" htmlFor="rev-detailed-input">Góp ý chi tiết gửi tác giả</label>
                <textarea
                  id="rev-detailed-input"
                  rows={2}
                  maxLength={BE_LIMITS.REVIEW_DETAILED_COMMENTS_MAX}
                  aria-invalid={Boolean(reviewErrors.detailedComments)}
                  aria-describedby={reviewErrors.detailedComments ? 'rev-detailed-error' : undefined}
                  className={`enterprise-input w-full p-2.5 mt-1 ${reviewErrors.detailedComments ? 'input-invalid' : ''}`.trim()}
                  value={detailedComments}
                  onChange={(e) => {
                    const val = e.target.value
                    setDetailedComments(val)
                    if (reviewErrors.detailedComments) {
                      setReviewErrors((prev) => ({
                        ...prev,
                        detailedComments: validateReviewField('detailedComments', val),
                      }))
                    }
                  }}
                />
                <FieldError id="rev-detailed-error" error={reviewErrors.detailedComments} />
              </div>

              <div>
                <label className="auth-form-label" htmlFor="rev-confidential-input">Nhận xét mật gửi Ban tổ chức</label>
                <textarea
                  id="rev-confidential-input"
                  rows={2}
                  maxLength={BE_LIMITS.REVIEW_CONFIDENTIAL_MAX}
                  aria-invalid={Boolean(reviewErrors.confidentialComments)}
                  aria-describedby={
                    reviewErrors.confidentialComments ? 'rev-confidential-error' : undefined
                  }
                  className={`enterprise-input w-full p-2.5 mt-1 ${reviewErrors.confidentialComments ? 'input-invalid' : ''}`.trim()}
                  value={confidentialComments}
                  onChange={(e) => {
                    const val = e.target.value
                    setConfidentialComments(val)
                    if (reviewErrors.confidentialComments) {
                      setReviewErrors((prev) => ({
                        ...prev,
                        confidentialComments: validateReviewField('confidentialComments', val),
                      }))
                    }
                  }}
                />
                <FieldError id="rev-confidential-error" error={reviewErrors.confidentialComments} />
              </div>

              <div className="ui-dialog-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={submittingReview}
                  onClick={() => setReviewTarget(null)}
                >
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary" disabled={submittingReview}>
                  {submittingReview ? 'Đang gửi...' : 'Nộp đánh giá'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={pendingSubmitReviewConfirm && Boolean(reviewTarget)}
        title="Xác nhận nộp phiếu phản biện chính thức"
        message={`Gửi phiếu đánh giá với điểm ${score}/10 cho bài báo ${reviewTarget?.paperCode ?? ''}? Ban tổ chức sẽ sử dụng đánh giá này để xét quyết định học thuật.`}
        confirmLabel="Xác nhận nộp đánh giá"
        variant="warning"
        loading={submittingReview}
        onConfirm={() => void executeSubmitReview()}
        onCancel={() => setPendingSubmitReviewConfirm(false)}
      />
    </div>
  )
}
