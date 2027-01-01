import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Filter,
  Users,
} from 'lucide-react'
import { TopHeader } from '../layouts/TopHeader'
import { DonutChart } from '../components/charts/DonutChart'
import { ErrorStateBlock } from '../components/ui/ErrorStateBlock'
import { DashboardSkeleton } from '../components/ui/LoadingSkeleton'
import { EmptyContentCard } from '../components/EmptyContentCard'
import { useAuth } from '../contexts/AuthContext'
import {
  conferencesApi,
  type ConferenceDto,
  type DashboardSummaryDto,
} from '../api/conferencesApi'
import { papersApi, type BackendPaperDto } from '../api/papersApi'
import { PaperStatusBadge } from '../components/ui/PaperStatusBadge'
import { getApiErrorMessage } from '../types/apiResponse'
import { useToast } from '../components/ui/ToastProvider'

export const DashboardPage: React.FC = () => {
  const { user } = useAuth()
  const toast = useToast()
  const userRoles = user?.roles ?? []
  const isManager =
    userRoles.includes('Administrator') || userRoles.includes('Organizer')
  const isReviewer = userRoles.includes('Reviewer')

  const [summary, setSummary] = useState<DashboardSummaryDto | null>(null)
  const [conferences, setConferences] = useState<ConferenceDto[]>([])
  const [papers, setPapers] = useState<BackendPaperDto[]>([])
  const [loading, setLoading] = useState(true)
  const [conferencesError, setConferencesError] = useState<string | null>(null)
  const [papersError, setPapersError] = useState<string | null>(null)
  const [summaryError, setSummaryError] = useState<string | null>(null)
  const requestSeqRef = useRef(0)

  const loadDashboard = useCallback(async () => {
    const seq = ++requestSeqRef.current
    const [confRes, paperRes, sumRes] = await Promise.allSettled([
      conferencesApi.getAll(),
      papersApi.getAll(),
      isManager
        ? conferencesApi.getDashboardSummary()
        : Promise.resolve<DashboardSummaryDto | null>(null),
    ])

    if (seq !== requestSeqRef.current) return

    let firstError: string | null = null

    if (confRes.status === 'fulfilled') {
      setConferences(confRes.value)
      setConferencesError(null)
    } else {
      const msg = getApiErrorMessage(confRes.reason)
      setConferencesError(msg)
      firstError = firstError ?? msg
    }

    if (paperRes.status === 'fulfilled') {
      setPapers(paperRes.value)
      setPapersError(null)
    } else {
      const msg = getApiErrorMessage(paperRes.reason)
      setPapersError(msg)
      firstError = firstError ?? msg
    }

    if (sumRes.status === 'fulfilled') {
      setSummary(sumRes.value)
      setSummaryError(null)
    } else {
      const msg = getApiErrorMessage(sumRes.reason)
      setSummaryError(msg)
      firstError = firstError ?? msg
    }

    setLoading(false)

    if (firstError) {
      toast.error(firstError)
    }
  }, [isManager, toast])

  useEffect(() => {
    let active = true
    void Promise.resolve().then(() => {
      if (active) void loadDashboard()
    })
    return () => {
      active = false
    }
  }, [loadDashboard])

  const handleRetry = () => {
    setLoading(true)
    setConferencesError(null)
    setPapersError(null)
    setSummaryError(null)
    void loadDashboard()
  }

  if (loading) {
    return (
      <>
        <TopHeader
          title="Tổng quan Hệ thống ConferenceAI"
          subtitle="Đang tải số liệu thực tế từ hệ thống..."
        />
        <DashboardSkeleton />
      </>
    )
  }

  const totalPapers = papers.length
  const submittedCount = papers.filter((p) => p.status === 1).length
  const underReviewCount = papers.filter((p) => p.status === 2).length
  const revisionCount = papers.filter((p) => p.status === 3).length
  const acceptedCount = papers.filter((p) => p.status === 4).length
  const rejectedCount = papers.filter((p) => p.status === 5).length

  const mySubmittedPapers = papers.filter((p) => p.submittedByUserId === user?.id)
  const assignedToMePapers = papers.filter((p) => p.submittedByUserId !== user?.id)
  const myUnderReviewCount = mySubmittedPapers.filter((p) => p.status === 2).length
  const myAcceptedCount = mySubmittedPapers.filter((p) => p.status === 4).length
  const assignedInProgressCount = assignedToMePapers.filter((p) => p.status === 2).length

  const statusSegments =
    totalPapers === 0
      ? []
      : [
          {
            name: `Mới nộp (${submittedCount})`,
            percentage: Math.round((submittedCount / totalPapers) * 100),
            color: '#2563EB',
          },
          {
            name: `Đang phản biện (${underReviewCount})`,
            percentage: Math.round((underReviewCount / totalPapers) * 100),
            color: '#F59E0B',
          },
          {
            name: `Cần chỉnh sửa (${revisionCount})`,
            percentage: Math.round((revisionCount / totalPapers) * 100),
            color: '#8B5CF6',
          },
          {
            name: `Chấp nhận (${acceptedCount})`,
            percentage: Math.round((acceptedCount / totalPapers) * 100),
            color: '#16A34A',
          },
          {
            name: `Từ chối (${rejectedCount})`,
            percentage: Math.round((rejectedCount / totalPapers) * 100),
            color: '#DC2626',
          },
        ].filter((s) => s.percentage > 0)

  return (
    <>
      <TopHeader
        title="Tổng quan Hệ thống ConferenceAI"
        subtitle={
          isManager
            ? 'Thống kê thực tế hội thảo, tài khoản, bài nộp và tiến độ phản biện'
            : isReviewer
              ? 'Theo dõi hội thảo đang mở, bài nộp của bạn và các bài được phân công phản biện'
              : 'Theo dõi hội thảo đang mở và danh sách bài báo của bạn'
        }
      />

      <div className="page-container">
        {isManager && summary ? (
          <div className="stat-grid-4">
            <div className="stat-card">
              <div className="stat-card-info">
                <span className="stat-card-label">Tổng số hội thảo</span>
                <span className="stat-card-value tabular-nums">{summary.totalConferences}</span>
                <span className="stat-card-sub tabular-nums">
                  Đang mở: {summary.openConferences} · Phản biện: {summary.underReviewConferences}
                </span>
              </div>
              <div className="stat-card-icon blue" aria-hidden="true">
                <Calendar size={24} />
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-card-info">
                <span className="stat-card-label">Tổng số bài nộp</span>
                <span className="stat-card-value tabular-nums">{papersError ? '—' : totalPapers}</span>
                <span className="stat-card-sub tabular-nums">
                  {papersError
                    ? 'Lỗi tải bài nộp'
                    : `Đang phản biện: ${underReviewCount} · Chấp nhận: ${acceptedCount}`}
                </span>
              </div>
              <div className="stat-card-icon green" aria-hidden="true">
                <FileText size={24} />
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-card-info">
                <span className="stat-card-label">Người dùng &amp; Reviewer</span>
                <span className="stat-card-value tabular-nums">{summary.totalUsers}</span>
                <span className="stat-card-sub tabular-nums">
                  Tác giả: {summary.totalAuthors} · Reviewer: {summary.totalReviewers}
                </span>
              </div>
              <div className="stat-card-icon purple" aria-hidden="true">
                <Users size={24} />
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-card-info">
                <span className="stat-card-label">Yêu cầu Reviewer chờ duyệt</span>
                <span className="stat-card-value tabular-nums">{summary.pendingReviewerRequests}</span>
                <span className="stat-card-sub tabular-nums">
                  Chủ đề chuyên môn: {summary.totalTopics}
                </span>
              </div>
              <div className="stat-card-icon amber" aria-hidden="true">
                <Clock size={24} />
              </div>
            </div>
          </div>
        ) : (
          <div className="stat-grid-4">
            <div className="stat-card">
              <div className="stat-card-info">
                <span className="stat-card-label">Hội thảo đang mở nộp bài</span>
                <span className="stat-card-value tabular-nums">
                  {conferencesError ? '—' : conferences.filter((c) => c.status === 2).length}
                </span>
              </div>
              <div className="stat-card-icon blue" aria-hidden="true">
                <Calendar size={24} />
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-card-info">
                <span className="stat-card-label">Bài báo tôi đã nộp</span>
                <span className="stat-card-value tabular-nums">
                  {papersError ? '—' : mySubmittedPapers.length}
                </span>
                <span className="stat-card-sub tabular-nums">
                  {papersError
                    ? 'Lỗi tải bài nộp'
                    : `Đang phản biện: ${myUnderReviewCount}`}
                </span>
              </div>
              <div className="stat-card-icon purple" aria-hidden="true">
                <FileText size={24} />
              </div>
            </div>
            {isReviewer || assignedToMePapers.length > 0 ? (
              <div className="stat-card">
                <div className="stat-card-info">
                  <span className="stat-card-label">Được phân công phản biện</span>
                  <span className="stat-card-value tabular-nums">
                    {papersError ? '—' : assignedToMePapers.length}
                  </span>
                  <span className="stat-card-sub tabular-nums">
                    {papersError
                      ? 'Lỗi tải dữ liệu'
                      : `Đang chấm: ${assignedInProgressCount}`}
                  </span>
                </div>
                <div className="stat-card-icon amber" aria-hidden="true">
                  <Clock size={24} />
                </div>
              </div>
            ) : (
              <div className="stat-card">
                <div className="stat-card-info">
                  <span className="stat-card-label">Bài của tôi đang phản biện</span>
                  <span className="stat-card-value tabular-nums">
                    {papersError ? '—' : myUnderReviewCount}
                  </span>
                </div>
                <div className="stat-card-icon amber" aria-hidden="true">
                  <Clock size={24} />
                </div>
              </div>
            )}
            <div className="stat-card">
              <div className="stat-card-info">
                <span className="stat-card-label">Bài của tôi được chấp nhận</span>
                <span className="stat-card-value tabular-nums">
                  {papersError ? '—' : myAcceptedCount}
                </span>
              </div>
              <div className="stat-card-icon green" aria-hidden="true">
                <CheckCircle2 size={24} />
              </div>
            </div>
          </div>
        )}

        <div className="charts-grid-2">
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Phân bố trạng thái bài báo</h2>
            </div>
            {papersError ? (
              <ErrorStateBlock compact message={papersError} onRetry={handleRetry} />
            ) : statusSegments.length === 0 ? (
              <EmptyContentCard
                title="Chưa có dữ liệu bài báo"
                subtitle="Biểu đồ phân bố trạng thái sẽ hiển thị khi có bài báo được nộp vào hệ thống."
              />
            ) : (
              <DonutChart
                segments={statusSegments}
                centerNumber={totalPapers}
                centerLabel="BÀI BÁO"
                size={210}
              />
            )}
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="card-title">
                {isManager ? 'Hoạt động gần đây (Audit Log)' : 'Hội thảo hiện có'}
              </h2>
              <Link
                to={isManager ? '/audit-logs' : '/conferences'}
                className="btn btn-secondary btn-sm"
              >
                Xem tất cả
              </Link>
            </div>

            {isManager ? (
              summaryError ? (
                <ErrorStateBlock compact message={summaryError} onRetry={handleRetry} />
              ) : !summary || summary.recentAuditLogs.length === 0 ? (
                <EmptyContentCard
                  title="Chưa có hoạt động gần đây"
                  subtitle="Nhật ký thao tác hệ thống sẽ tự động cập nhật tại đây."
                />
              ) : (
                <div className="space-y-2.5">
                  {summary.recentAuditLogs.slice(0, 6).map((log) => (
                    <div key={log.id} className="activity-row-item">
                      <div style={{ minWidth: 0 }}>
                        <span className="badge badge-blue" style={{ marginRight: '8px' }}>
                          {log.action}
                        </span>
                        <span className="activity-row-title">{log.details || log.entityName}</span>
                      </div>
                      <span className="activity-row-meta tabular-nums whitespace-nowrap">
                        {new Date(log.createdAt).toLocaleDateString('vi-VN')}
                      </span>
                    </div>
                  ))}
                </div>
              )
            ) : conferencesError ? (
              <ErrorStateBlock compact message={conferencesError} onRetry={handleRetry} />
            ) : conferences.length === 0 ? (
              <EmptyContentCard
                title="Chưa có hội thảo khả dụng"
                subtitle="Danh sách hội thảo khoa học sẽ xuất hiện tại đây khi Ban tổ chức công bố."
              />
            ) : (
              <div className="space-y-2.5">
                {conferences.slice(0, 5).map((conf) => (
                  <Link
                    key={conf.id}
                    to={`/conferences/${conf.id}`}
                    className="activity-row-item"
                  >
                    <div style={{ minWidth: 0 }}>
                      <div className="activity-row-title">{conf.title}</div>
                      <div className="activity-row-meta font-mono-code">{conf.acronym}</div>
                    </div>
                    <span className="link-btn">Chi tiết →</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Bài nộp gần đây</h2>
            <Link to="/submissions" className="btn btn-secondary btn-sm">
              <Filter size={14} aria-hidden="true" />
              <span>Quản lý bài nộp</span>
            </Link>
          </div>

          {papersError ? (
            <ErrorStateBlock compact message={papersError} onRetry={handleRetry} />
          ) : papers.length === 0 ? (
            <EmptyContentCard
              title="Chưa có bài nộp nào"
              subtitle="Các bài báo bạn nộp hoặc được phân công phản biện sẽ hiển thị tại bảng này."
            />
          ) : (
            <div className="table-container">
              <table className="custom-table">
                <thead>
                  <tr>
                    <th>MÃ BÀI</th>
                    <th>TÊN BÀI BÁO</th>
                    <th>HỘI THẢO</th>
                    <th>CHỦ ĐỀ</th>
                    <th>TRẠNG THÁI</th>
                    <th className="table-col-numeric">NGÀY NỘP</th>
                    <th className="table-col-actions">HÀNH ĐỘNG</th>
                  </tr>
                </thead>
                <tbody>
                  {papers.slice(0, 6).map((paper) => {
                    const isMineSubmitted = paper.submittedByUserId === user?.id
                    return (
                      <tr key={paper.id}>
                        <td>
                          <Link to={`/submissions/${paper.id}`} className="table-code-link">
                            {paper.code}
                          </Link>
                        </td>
                        <td style={{ maxWidth: '340px' }}>
                          <div className="flex items-center gap-2 flex-wrap">
                            <Link to={`/submissions/${paper.id}`} className="table-title-link">
                              {paper.title}
                            </Link>
                            {!isManager && (
                              <span
                                className={`badge ${isMineSubmitted ? 'badge-blue' : 'badge-purple'}`}
                              >
                                {isMineSubmitted ? 'Bài tôi nộp' : 'Phân công chấm'}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="font-mono-code text-xs">{paper.conferenceAcronym}</td>
                        <td>
                          <span className="badge badge-blue">
                            {paper.primaryTopicName || 'Chưa phân chủ đề'}
                          </span>
                        </td>
                        <td>
                          <PaperStatusBadge status={paper.status} />
                        </td>
                        <td className="table-col-numeric activity-row-meta">
                          {new Date(paper.createdAt).toLocaleDateString('vi-VN')}
                        </td>
                        <td className="table-col-actions">
                          <Link to={`/submissions/${paper.id}`} className="link-btn">
                            Xem chi tiết
                          </Link>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
