import React, { useCallback, useEffect, useRef, useState } from 'react'
import { AlertTriangle, CheckCircle2, FileText, Info, Send, XCircle } from 'lucide-react'
import { authApi } from '../api/authApi'
import {
  reviewerRequestsApi,
  type ReviewerRequestDto,
  type ReviewerRequestStatusValue,
} from '../api/reviewerRequestsApi'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../components/ui/ToastProvider'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { InputDialog } from '../components/ui/InputDialog'
import { ErrorStateBlock } from '../components/ui/ErrorStateBlock'
import { TableSkeleton } from '../components/ui/LoadingSkeleton'
import { FieldError } from '../components/ui/FieldError'
import { EmptyContentCard } from '../components/EmptyContentCard'
import { getApiErrorMessage } from '../types/apiResponse'
import {
  BE_LIMITS,
  focusFirstErrorField,
  hasAnyError,
  mapServerValidationErrors,
  validateLength,
  validateRequired,
} from '../utils/validation'

function getRequestStatusBadge(status: ReviewerRequestStatusValue) {
  switch (status) {
    case 1:
      return <span className="badge badge-amber">Chờ duyệt</span>
    case 2:
      return <span className="badge badge-green">Đã duyệt</span>
    case 3:
      return <span className="badge badge-red">Đã từ chối</span>
    case 4:
      return <span className="badge badge-gray">Đã hủy</span>
    default:
      return <span className="badge badge-gray">Không rõ</span>
  }
}

export const ReviewerRequestsPage: React.FC = () => {
  const { user } = useAuth()
  const toast = useToast()

  const userRoles = user?.roles ?? []
  const isManager =
    userRoles.includes('Administrator') || userRoles.includes('Organizer')
  const isAlreadyReviewer = userRoles.includes('Reviewer')

  const [myRequests, setMyRequests] = useState<ReviewerRequestDto[]>([])
  const [myError, setMyError] = useState<string | null>(null)
  const [loadingMy, setLoadingMy] = useState(true)

  const [allRequests, setAllRequests] = useState<ReviewerRequestDto[]>([])
  const [allError, setAllError] = useState<string | null>(null)
  const [loadingAll, setLoadingAll] = useState(isManager)
  const [statusFilter, setStatusFilter] = useState<string>('all')

  const [institution, setInstitution] = useState(user?.organization ?? '')
  const [expertise, setExpertise] = useState(user?.researchFields ?? '')
  const [submitting, setSubmitting] = useState(false)

  const [approveTarget, setApproveTarget] = useState<ReviewerRequestDto | null>(null)
  const [rejectTarget, setRejectTarget] = useState<ReviewerRequestDto | null>(null)
  const [processingAction, setProcessingAction] = useState(false)
  const [viewingProofUserId, setViewingProofUserId] = useState<string | null>(null)

  const requestSeqRef = useRef(0)

  const loadData = useCallback(async () => {
    const seq = ++requestSeqRef.current
    const filterVal =
      statusFilter === 'all'
        ? undefined
        : (Number(statusFilter) as ReviewerRequestStatusValue)

    const [myResult, allResult] = await Promise.allSettled([
      reviewerRequestsApi.getMyRequests(),
      isManager ? reviewerRequestsApi.getAll(filterVal) : Promise.resolve<ReviewerRequestDto[]>([]),
    ])

    if (seq !== requestSeqRef.current) return

    let primaryErrorMsg: string | null = null

    if (myResult.status === 'fulfilled') {
      setMyRequests(myResult.value)
      setMyError(null)
    } else {
      const msg = getApiErrorMessage(myResult.reason)
      setMyError(msg)
      primaryErrorMsg = msg
    }
    setLoadingMy(false)

    if (isManager) {
      if (allResult.status === 'fulfilled') {
        setAllRequests(allResult.value)
        setAllError(null)
      } else {
        const msg = getApiErrorMessage(allResult.reason)
        setAllError(msg)
        if (!primaryErrorMsg) {
          primaryErrorMsg = msg
        }
      }
      setLoadingAll(false)
    } else {
      setLoadingAll(false)
    }

    if (primaryErrorMsg) {
      toast.error(primaryErrorMsg)
    }
  }, [isManager, statusFilter, toast])

  useEffect(() => {
    let active = true
    void Promise.resolve().then(() => {
      if (active) void loadData()
    })
    return () => {
      active = false
    }
  }, [loadData])

  const handleRetry = () => {
    setLoadingMy(true)
    setMyError(null)
    if (isManager) {
      setLoadingAll(true)
      setAllError(null)
    }
    void loadData()
  }

  const [formErrors, setFormErrors] = useState<{
    institution?: string | null
    expertise?: string | null
  }>({})

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanInstitution = institution.trim()
    const cleanExpertise = expertise.trim()

    const nextErrors = {
      institution:
        validateRequired(cleanInstitution, 'đơn vị công tác') ??
        validateLength(cleanInstitution, 'Đơn vị công tác', {
          max: BE_LIMITS.REVIEWER_INSTITUTION_MAX,
        }),
      expertise:
        validateRequired(cleanExpertise, 'lĩnh vực chuyên môn') ??
        validateLength(cleanExpertise, 'Lĩnh vực chuyên môn', {
          max: BE_LIMITS.REVIEWER_EXPERTISE_MAX,
        }),
    }
    setFormErrors(nextErrors)
    if (hasAnyError(nextErrors)) {
      focusFirstErrorField(nextErrors, [
        { field: 'institution', id: 'req-institution' },
        { field: 'expertise', id: 'req-expertise' },
      ])
      return
    }

    setSubmitting(true)
    try {
      await reviewerRequestsApi.create({
        institution: cleanInstitution,
        expertise: cleanExpertise,
      })
      toast.success('Đã gửi yêu cầu trở thành Người phản biện thành công.')
      setFormErrors({})
      await loadData()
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

  const handleApprove = async () => {
    if (!approveTarget) return
    setProcessingAction(true)
    try {
      await reviewerRequestsApi.approve(approveTarget.id)
      toast.success(
        `Đã phê duyệt yêu cầu của ${approveTarget.fullName}. Người dùng cần đăng xuất và đăng nhập lại để cập nhật phiên quyền Reviewer.`,
      )
      setApproveTarget(null)
      await loadData()
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setProcessingAction(false)
    }
  }

  const handleReject = async (reason: string) => {
    if (!rejectTarget) return
    setProcessingAction(true)
    try {
      await reviewerRequestsApi.reject(rejectTarget.id, reason)
      toast.info(`Đã từ chối yêu cầu của ${rejectTarget.fullName}.`)
      setRejectTarget(null)
      await loadData()
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setProcessingAction(false)
    }
  }

  const handleViewAcademicProof = async (req: ReviewerRequestDto) => {
    setViewingProofUserId(req.userId)
    try {
      const blob = await authApi.fetchAcademicProofBlob(req.userId)
      const blobUrl = URL.createObjectURL(blob)
      const opened = window.open(blobUrl, '_blank', 'noopener,noreferrer')
      if (!opened) {
        const link = document.createElement('a')
        link.href = blobUrl
        link.download = req.academicProofFileName || 'academic-proof'
        link.click()
      }
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000)
    } catch (err) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setViewingProofUserId(null)
    }
  }

  const hasPendingRequest = !myError && myRequests.some((req) => req.status === 1)
  const hasApprovedRequestPendingRelogin =
    !isAlreadyReviewer && !myError && myRequests.some((req) => req.status === 2)

  return (
    <div className="page-container">
      <div className="view-header-bar">
        <div>
          <h1 className="view-title-main">Yêu cầu Trở thành Người phản biện</h1>
          <p className="view-sub-text">
            Đăng ký tham gia hội đồng phản biện khoa học và xét duyệt hồ sơ ứng viên
          </p>
        </div>
      </div>

      {hasApprovedRequestPendingRelogin && (
        <div className="auth-info-banner" role="status">
          <Info size={18} className="icon-primary" aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>
            Yêu cầu trở thành <strong>Người phản biện</strong> của bạn đã được phê duyệt. Vui lòng{' '}
            <strong>Đăng xuất và Đăng nhập lại</strong> để làm mới phiên quyền (JWT) và hiển thị mục{' '}
            <strong>Bài được phân công</strong> trên thanh điều hướng.
          </span>
        </div>
      )}

      {!isAlreadyReviewer && (
        <form onSubmit={handleSubmitRequest} noValidate className="card space-y-4">
          <div className="card-header">
            <h2 className="card-title">Gửi đơn đăng ký làm Phản biện viên</h2>
          </div>

          {hasPendingRequest && (
            <div className="ui-warning-banner" role="status">
              <AlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '1px' }} />
              <span>
                Bạn hiện đang có yêu cầu ở trạng thái <strong>Chờ duyệt</strong>. Ban tổ chức sẽ xem xét hồ sơ của bạn trước khi cấp quyền Người phản biện.
              </span>
            </div>
          )}

          <div className="settings-form-grid">
            <div>
              <label htmlFor="req-institution" className="auth-form-label">Đơn vị công tác *</label>
              <input
                id="req-institution"
                type="text"
                required
                maxLength={BE_LIMITS.REVIEWER_INSTITUTION_MAX}
                aria-invalid={Boolean(formErrors.institution)}
                aria-describedby={formErrors.institution ? 'req-institution-error' : undefined}
                className={`enterprise-input w-full p-2.5 mt-1 ${formErrors.institution ? 'input-invalid' : ''}`.trim()}
                value={institution}
                onChange={(e) => {
                  const val = e.target.value
                  setInstitution(val)
                  if (formErrors.institution) {
                    setFormErrors((prev) => ({
                      ...prev,
                      institution:
                        validateRequired(val, 'đơn vị công tác') ??
                        validateLength(val, 'Đơn vị công tác', {
                          max: BE_LIMITS.REVIEWER_INSTITUTION_MAX,
                        }),
                    }))
                  }
                }}
                onBlur={() =>
                  setFormErrors((prev) => ({
                    ...prev,
                    institution:
                      validateRequired(institution, 'đơn vị công tác') ??
                      validateLength(institution, 'Đơn vị công tác', {
                        max: BE_LIMITS.REVIEWER_INSTITUTION_MAX,
                      }),
                  }))
                }
                placeholder="VD: Trường ĐH Bách khoa Hà Nội"
              />
              <FieldError id="req-institution-error" error={formErrors.institution} />
            </div>
            <div>
              <label htmlFor="req-expertise" className="auth-form-label">Lĩnh vực chuyên môn *</label>
              <input
                id="req-expertise"
                type="text"
                required
                maxLength={BE_LIMITS.REVIEWER_EXPERTISE_MAX}
                aria-invalid={Boolean(formErrors.expertise)}
                aria-describedby={formErrors.expertise ? 'req-expertise-error' : undefined}
                className={`enterprise-input w-full p-2.5 mt-1 ${formErrors.expertise ? 'input-invalid' : ''}`.trim()}
                value={expertise}
                onChange={(e) => {
                  const val = e.target.value
                  setExpertise(val)
                  if (formErrors.expertise) {
                    setFormErrors((prev) => ({
                      ...prev,
                      expertise:
                        validateRequired(val, 'lĩnh vực chuyên môn') ??
                        validateLength(val, 'Lĩnh vực chuyên môn', {
                          max: BE_LIMITS.REVIEWER_EXPERTISE_MAX,
                        }),
                    }))
                  }
                }}
                onBlur={() =>
                  setFormErrors((prev) => ({
                    ...prev,
                    expertise:
                      validateRequired(expertise, 'lĩnh vực chuyên môn') ??
                      validateLength(expertise, 'Lĩnh vực chuyên môn', {
                        max: BE_LIMITS.REVIEWER_EXPERTISE_MAX,
                      }),
                  }))
                }
                placeholder="VD: Deep Learning, NLP, Computer Vision"
              />
              <FieldError id="req-expertise-error" error={formErrors.expertise} />
            </div>
          </div>

          <div className="flex justify-end">
            <button type="submit" disabled={submitting} className="btn btn-primary">
              <Send size={15} aria-hidden="true" />
              <span>{submitting ? 'Đang gửi...' : 'Gửi yêu cầu'}</span>
            </button>
          </div>
        </form>
      )}

      <div className="card table-card">
        <div className="card-header card-header--table">
          <h2 className="card-title">Yêu cầu của tôi</h2>
        </div>

        {myError ? (
          <ErrorStateBlock compact message={myError} onRetry={handleRetry} />
        ) : loadingMy ? (
          <TableSkeleton rows={3} columns={5} />
        ) : myRequests.length === 0 ? (
          <div className="table-empty-wrap">
            <EmptyContentCard
              title="Bạn chưa gửi yêu cầu nào"
              subtitle="Điền thông tin đơn vị công tác và lĩnh vực chuyên môn ở biểu mẫu phía trên để đăng ký trở thành Người phản biện."
            />
          </div>
        ) : (
          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>ĐƠN VỊ CÔNG TÁC</th>
                  <th>CHUYÊN MÔN</th>
                  <th className="table-col-numeric">NGÀY GỬI</th>
                  <th>TRẠNG THÁI</th>
                  <th>GHI CHÚ / LÝ DO</th>
                </tr>
              </thead>
              <tbody>
                {myRequests.map((req) => (
                  <tr key={req.id}>
                    <td className="activity-row-title">{req.institution}</td>
                    <td>{req.expertise}</td>
                    <td className="table-col-numeric text-xs text-slate-600">
                      {new Date(req.createdAt).toLocaleString('vi-VN')}
                    </td>
                    <td>{getRequestStatusBadge(req.status)}</td>
                    <td className="text-xs text-slate-600">{req.rejectionReason || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {isManager && (
        <div className="card table-card">
          <div className="filter-bar-single-row">
            <h2 className="card-title">Danh sách xét duyệt (Ban tổ chức / Quản trị)</h2>
            <select
              className="filter-select-craft"
              aria-label="Lọc theo trạng thái yêu cầu Reviewer"
              value={statusFilter}
              onChange={(e) => {
                setLoadingAll(true)
                setAllError(null)
                setStatusFilter(e.target.value)
              }}
            >
              <option value="all">Trạng thái: Tất cả</option>
              <option value="1">Chờ duyệt</option>
              <option value="2">Đã duyệt</option>
              <option value="3">Đã từ chối</option>
            </select>
          </div>

          {allError ? (
            <ErrorStateBlock compact message={allError} onRetry={handleRetry} />
          ) : loadingAll ? (
            <TableSkeleton rows={5} columns={6} />
          ) : allRequests.length === 0 ? (
            <div className="table-empty-wrap">
              <EmptyContentCard
                title="Không có yêu cầu nào"
                subtitle="Chưa có hồ sơ đăng ký Người phản biện phù hợp với bộ lọc hiện tại."
              />
            </div>
          ) : (
            <div className="table-container">
              <table className="custom-table">
                <thead>
                  <tr>
                    <th>ỨNG VIÊN</th>
                    <th>EMAIL</th>
                    <th>ĐƠN VỊ</th>
                    <th>CHUYÊN MÔN</th>
                    <th>TRẠNG THÁI</th>
                    <th className="table-col-actions">HÀNH ĐỘNG</th>
                  </tr>
                </thead>
                <tbody>
                  {allRequests.map((req) => (
                    <tr key={req.id}>
                      <td className="activity-row-title">{req.fullName}</td>
                      <td className="font-mono-code text-xs text-slate-600">{req.email}</td>
                      <td>{req.institution}</td>
                      <td>{req.expertise}</td>
                      <td>{getRequestStatusBadge(req.status)}</td>
                      <td className="table-col-actions">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'nowrap', whiteSpace: 'nowrap' }}>
                          {req.hasAcademicProof && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              disabled={viewingProofUserId === req.userId}
                              title={req.academicProofFileName || 'Xem minh chứng học vị'}
                              onClick={() => void handleViewAcademicProof(req)}
                            >
                              <FileText size={13} aria-hidden="true" />
                              <span>
                                {viewingProofUserId === req.userId ? 'Đang mở...' : 'Xem minh chứng'}
                              </span>
                            </button>
                          )}
                          {req.status === 1 ? (
                            <>
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() => setApproveTarget(req)}
                              >
                                <CheckCircle2 size={13} aria-hidden="true" />
                                <span>Phê duyệt</span>
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm btn-danger-outline"
                                onClick={() => setRejectTarget(req)}
                              >
                                <XCircle size={13} aria-hidden="true" />
                                <span>Từ chối</span>
                              </button>
                            </>
                          ) : (
                            !req.hasAcademicProof && (
                              <span className="text-xs text-slate-500">
                                {req.rejectionReason || 'Đã xử lý'}
                              </span>
                            )
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        isOpen={!!approveTarget}
        title="Phê duyệt yêu cầu Phản biện viên"
        message={`Cấp vai trò Người phản biện (Reviewer) cho ${approveTarget?.fullName ?? ''}?`}
        confirmLabel="Phê duyệt"
        loading={processingAction}
        onConfirm={handleApprove}
        onCancel={() => setApproveTarget(null)}
      />

      <InputDialog
        isOpen={!!rejectTarget}
        title={`Từ chối yêu cầu: ${rejectTarget?.fullName ?? ''}`}
        label="Lý do từ chối *"
        placeholder="Nhập lý do từ chối hồ sơ..."
        confirmLabel="Xác nhận từ chối"
        validate={(val) => (!val.trim() ? 'Vui lòng nhập lý do từ chối.' : null)}
        onConfirm={handleReject}
        onCancel={() => setRejectTarget(null)}
      />
    </div>
  )
}
