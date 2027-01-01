import React, { useCallback, useEffect, useRef, useState } from 'react'
import { CheckCircle2, FileText, Send, XCircle } from 'lucide-react'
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
import { getApiErrorMessage } from '../types/apiResponse'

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

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanInstitution = institution.trim()
    const cleanExpertise = expertise.trim()

    if (!cleanInstitution) {
      toast.warning('Vui lòng nhập đơn vị công tác.')
      return
    }
    if (!cleanExpertise) {
      toast.warning('Vui lòng nhập lĩnh vực chuyên môn.')
      return
    }

    setSubmitting(true)
    try {
      await reviewerRequestsApi.create({
        institution: cleanInstitution,
        expertise: cleanExpertise,
      })
      toast.success('Đã gửi yêu cầu trở thành Người phản biện thành công.')
      await loadData()
    } catch (err) {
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
      toast.success(`Đã phê duyệt yêu cầu của ${approveTarget.fullName}.`)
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

      {!isAlreadyReviewer && (
        <form onSubmit={handleSubmitRequest} className="card space-y-4">
          <div className="card-header">
            <h2 className="card-title">Gửi đơn đăng ký làm Phản biện viên</h2>
          </div>

          {hasPendingRequest && (
            <div
              className="rounded-lg border px-4 py-3 text-sm"
              style={{
                backgroundColor: '#FFFBEB',
                borderColor: '#FDE68A',
                color: '#92400E',
              }}
            >
              Bạn hiện đang có yêu cầu ở trạng thái <strong>Chờ duyệt</strong>. Ban tổ chức sẽ xem xét hồ sơ của bạn trước khi cấp quyền Người phản biện.
            </div>
          )}

          <div className="settings-form-grid">
            <div>
              <label className="auth-form-label">Đơn vị công tác *</label>
              <input
                type="text"
                required
                className="enterprise-input w-full p-2.5 mt-1"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder="VD: Trường ĐH Bách khoa Hà Nội"
              />
            </div>
            <div>
              <label className="auth-form-label">Lĩnh vực chuyên môn *</label>
              <input
                type="text"
                required
                className="enterprise-input w-full p-2.5 mt-1"
                value={expertise}
                onChange={(e) => setExpertise(e.target.value)}
                placeholder="VD: Deep Learning, NLP, Computer Vision"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button type="submit" disabled={submitting} className="btn btn-primary">
              <Send size={15} />
              <span>{submitting ? 'Đang gửi...' : 'Gửi yêu cầu'}</span>
            </button>
          </div>
        </form>
      )}

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="card-header" style={{ padding: '18px 22px', marginBottom: 0 }}>
          <h2 className="card-title">Yêu cầu của tôi</h2>
        </div>

        {myError ? (
          <ErrorStateBlock compact message={myError} onRetry={handleRetry} />
        ) : (
          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>ĐƠN VỊ CÔNG TÁC</th>
                  <th>CHUYÊN MÔN</th>
                  <th>NGÀY GỬI</th>
                  <th>TRẠNG THÁI</th>
                  <th>GHI CHÚ / LÝ DO</th>
                </tr>
              </thead>
              <tbody>
                {loadingMy ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', color: '#64748b' }}>
                      Đang tải...
                    </td>
                  </tr>
                ) : myRequests.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', color: '#64748b' }}>
                      Bạn chưa gửi yêu cầu nào.
                    </td>
                  </tr>
                ) : (
                  myRequests.map((req) => (
                    <tr key={req.id}>
                      <td style={{ fontWeight: 600 }}>{req.institution}</td>
                      <td>{req.expertise}</td>
                      <td className="tabular-nums text-xs text-slate-600">
                        {new Date(req.createdAt).toLocaleString('vi-VN')}
                      </td>
                      <td>{getRequestStatusBadge(req.status)}</td>
                      <td className="text-xs text-slate-600">{req.rejectionReason || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {isManager && (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="filter-bar-single-row">
            <h2 className="card-title">Danh sách xét duyệt (Ban tổ chức / Quản trị)</h2>
            <select
              className="filter-select-craft"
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
                    <th>HÀNH ĐỘNG</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingAll ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', color: '#64748b' }}>
                        Đang tải...
                      </td>
                    </tr>
                  ) : allRequests.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', color: '#64748b' }}>
                        Không có yêu cầu nào.
                      </td>
                    </tr>
                  ) : (
                    allRequests.map((req) => (
                      <tr key={req.id}>
                        <td style={{ fontWeight: 600 }}>{req.fullName}</td>
                        <td className="font-mono-code text-xs text-slate-600">{req.email}</td>
                        <td>{req.institution}</td>
                        <td>{req.expertise}</td>
                        <td>{getRequestStatusBadge(req.status)}</td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'nowrap', whiteSpace: 'nowrap' }}>
                            {req.hasAcademicProof && (
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                disabled={viewingProofUserId === req.userId}
                                title={req.academicProofFileName || 'Xem minh chứng học vị'}
                                onClick={() => void handleViewAcademicProof(req)}
                              >
                                <FileText size={13} />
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
                                  <CheckCircle2 size={13} />
                                  <span>Phê duyệt</span>
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  style={{ color: '#DC2626' }}
                                  onClick={() => setRejectTarget(req)}
                                >
                                  <XCircle size={13} />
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
                    ))
                  )}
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
