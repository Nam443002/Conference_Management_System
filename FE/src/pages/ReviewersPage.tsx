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
import { InputDialog } from '../components/ui/InputDialog'
import { ErrorStateBlock } from '../components/ui/ErrorStateBlock'
import { getApiErrorMessage } from '../types/apiResponse'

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
  const [submittingReview, setSubmittingReview] = useState(false)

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
  }

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault()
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
      setReviewTarget(null)
      await loadData()
    } catch (err) {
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
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="filter-bar-single-row">
            <div className="filter-inputs-group">
              <div className="filter-search-box">
                <Search size={14} className="filter-search-icon" />
                <input
                  type="text"
                  className="filter-search-input"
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
          ) : (
            <div className="table-container">
              <table className="custom-table">
                <thead>
                  <tr>
                    <th>HỌ TÊN</th>
                    <th>EMAIL</th>
                    <th>ĐƠN VỊ</th>
                    <th>CHUYÊN MÔN</th>
                    <th>ĐANG CHẤM</th>
                    <th>ĐÃ HOÀN TẤT</th>
                    <th>ĐIỂM TB</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={7} style={{ textAlign: 'center', padding: '32px', color: '#64748b' }}>
                        Đang tải danh sách phản biện viên...
                      </td>
                    </tr>
                  ) : filteredCandidates.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ textAlign: 'center', padding: '32px', color: '#64748b' }}>
                        Chưa có dữ liệu.
                      </td>
                    </tr>
                  ) : (
                    filteredCandidates.map((rev) => (
                      <tr key={rev.userId}>
                        <td style={{ fontWeight: 600 }}>
                          {rev.academicTitle ? `${rev.academicTitle} ` : ''}
                          {rev.fullName}
                        </td>
                        <td className="font-mono-code text-xs text-slate-600">{rev.email}</td>
                        <td>{rev.organization}</td>
                        <td className="text-xs text-slate-600">{rev.researchFields || '—'}</td>
                        <td className="tabular-nums font-semibold">{rev.activeAssignmentsCount}</td>
                        <td className="tabular-nums">{rev.completedReviewsCount}</td>
                        <td className="tabular-nums">
                          {rev.averageScoreGiven !== null && rev.averageScoreGiven !== undefined
                            ? `${rev.averageScoreGiven}/10`
                            : '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="card-header" style={{ padding: '18px 22px', marginBottom: 0 }}>
          <h2 className="card-title">
            <ClipboardCheck size={17} color="var(--primary)" />
            <span>
              Danh sách Phân công Phản biện ({assignmentsError ? 'Lỗi' : assignments.length})
            </span>
          </h2>
        </div>

        {assignmentsError ? (
          <ErrorStateBlock compact message={assignmentsError} onRetry={handleRetry} />
        ) : (
          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>MÃ BÀI</th>
                  <th>TIÊU ĐỀ BÀI BÁO</th>
                  <th>HỘI THẢO</th>
                  {isManager && <th>PHẢN BIỆN VIÊN</th>}
                  <th>HẠN CHÓT</th>
                  <th>TRẠNG THÁI</th>
                  <th>ĐIỂM</th>
                  <th>HÀNH ĐỘNG</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={isManager ? 8 : 7} style={{ textAlign: 'center', padding: '32px', color: '#64748b' }}>
                      Đang tải danh sách phân công...
                    </td>
                  </tr>
                ) : assignments.length === 0 ? (
                  <tr>
                    <td colSpan={isManager ? 8 : 7} style={{ textAlign: 'center', padding: '32px', color: '#64748b' }}>
                      Chưa có dữ liệu.
                    </td>
                  </tr>
                ) : (
                assignments.map((a) => {
                  const isMine = a.reviewerId === user?.id
                  return (
                    <tr key={a.id}>
                      <td className="font-mono-code font-semibold" style={{ whiteSpace: 'nowrap' }}>
                        <Link to={`/submissions/${a.paperId}`} style={{ color: 'var(--primary)', textDecoration: 'none' }}>
                          {a.paperCode}
                        </Link>
                      </td>
                      <td style={{ maxWidth: '280px', fontWeight: 600 }}>{a.paperTitle}</td>
                      <td className="font-mono-code text-xs">{a.conferenceAcronym}</td>
                      {isManager && <td className="text-xs">{a.reviewerName}</td>}
                      <td className="tabular-nums text-xs text-slate-600">
                        {new Date(a.dueDate).toLocaleDateString('vi-VN')}
                      </td>
                      <td>{getAssignmentStatusBadge(a.status)}</td>
                      <td className="tabular-nums font-semibold">
                        {a.review ? `${a.review.score}/10` : '—'}
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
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
                                <CheckCircle2 size={13} />
                                <span>Nhận lời</span>
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                style={{ color: '#DC2626' }}
                                onClick={() => setDeclineTarget(a)}
                              >
                                <XCircle size={13} />
                                <span>Từ chối</span>
                              </button>
                            </>
                          )}
                          {isMine && (a.status === 2 || a.status === 4) && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => openReviewModal(a)}
                            >
                              {a.review ? 'Sửa đánh giá' : 'Chấm bài'}
                            </button>
                          )}
                          <Link to={`/submissions/${a.paperId}`} className="btn btn-secondary btn-sm">
                            Xem bài
                          </Link>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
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
        <div className="ui-dialog-overlay" onClick={() => !submittingReview && setReviewTarget(null)}>
          <div
            className="ui-dialog-panel"
            style={{ maxWidth: '600px', maxHeight: '90vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="ui-dialog-header">
              <h3 className="ui-dialog-title">
                Đánh giá phản biện: {reviewTarget.paperCode}
              </h3>
              <button
                type="button"
                className="ui-dialog-close"
                onClick={() => setReviewTarget(null)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmitReview} className="space-y-3">
              <div className="settings-form-grid">
                <div>
                  <label className="auth-form-label">Điểm tổng quan (0 – 10) *</label>
                  <input
                    type="number"
                    min={0}
                    max={10}
                    step={0.5}
                    required
                    className="enterprise-input w-full p-2.5 mt-1"
                    value={score}
                    onChange={(e) => setScore(Number(e.target.value))}
                  />
                </div>
                <div>
                  <label className="auth-form-label">Khuyến nghị *</label>
                  <select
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
                <label className="auth-form-label">Tóm tắt đánh giá *</label>
                <textarea
                  required
                  rows={3}
                  className="enterprise-input w-full p-2.5 mt-1"
                  value={evaluationSummary}
                  onChange={(e) => setEvaluationSummary(e.target.value)}
                />
              </div>

              <div>
                <label className="auth-form-label">Điểm mạnh</label>
                <textarea
                  rows={2}
                  className="enterprise-input w-full p-2.5 mt-1"
                  value={strengths}
                  onChange={(e) => setStrengths(e.target.value)}
                />
              </div>

              <div>
                <label className="auth-form-label">Điểm yếu / Hạn chế</label>
                <textarea
                  rows={2}
                  className="enterprise-input w-full p-2.5 mt-1"
                  value={weaknesses}
                  onChange={(e) => setWeaknesses(e.target.value)}
                />
              </div>

              <div>
                <label className="auth-form-label">Góp ý chi tiết gửi tác giả</label>
                <textarea
                  rows={2}
                  className="enterprise-input w-full p-2.5 mt-1"
                  value={detailedComments}
                  onChange={(e) => setDetailedComments(e.target.value)}
                />
              </div>

              <div>
                <label className="auth-form-label">Nhận xét mật gửi Ban tổ chức</label>
                <textarea
                  rows={2}
                  className="enterprise-input w-full p-2.5 mt-1"
                  value={confidentialComments}
                  onChange={(e) => setConfidentialComments(e.target.value)}
                />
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
    </div>
  )
}
