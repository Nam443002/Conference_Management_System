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
import {
  conferencesApi,
  type ConferenceDto,
  type DashboardSummaryDto,
} from '../api/conferencesApi'
import { papersApi, type BackendPaperDto } from '../api/papersApi'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../components/ui/ToastProvider'
import { PaperStatusBadge } from '../components/ui/PaperStatusBadge'
import { ErrorStateBlock } from '../components/ui/ErrorStateBlock'
import { getApiErrorMessage } from '../types/apiResponse'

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
    const [confRes, paperRes, summaryRes] = await Promise.allSettled([
      conferencesApi.getAll(),
      papersApi.getAll(),
      isManager ? conferencesApi.getDashboardSummary() : Promise.resolve<DashboardSummaryDto | null>(null),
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

    if (summaryRes.status === 'fulfilled') {
      setSummary(summaryRes.value)
      setSummaryError(null)
    } else {
      const msg = getApiErrorMessage(summaryRes.reason)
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
          title="Bảng điều khiển ConferenceAI"
          subtitle="Đang tải số liệu thực tế từ hệ thống..."
        />
        <div className="page-container" style={{ textAlign: 'center', padding: '60px' }}>
          <p style={{ color: '#64748b' }}>Đang nạp dữ liệu bảng điều khiển...</p>
        </div>
      </>
    )
  }

  const totalPapers = papers.length
  const submittedCount = papers.filter((p) => p.status === 1).length
  const underReviewCount = papers.filter((p) => p.status === 2).length
  const revisionCount = papers.filter((p) => p.status === 3).length
  const acceptedCount = papers.filter((p) => p.status === 4).length
  const rejectedCount = papers.filter((p) => p.status === 5).length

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
                <span className="stat-card-value">{summary.totalConferences}</span>
                <span className="stat-card-sub">
                  Đang mở: {summary.openConferences} · Phản biện: {summary.underReviewConferences}
                </span>
              </div>
              <div className="stat-card-icon blue">
                <Calendar size={24} />
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-card-info">
                <span className="stat-card-label">Tổng số bài nộp</span>
                <span className="stat-card-value">{papersError ? '—' : totalPapers}</span>
                <span className="stat-card-sub">
                  {papersError
                    ? 'Lỗi tải bài nộp'
                    : `Đang phản biện: ${underReviewCount} · Chấp nhận: ${acceptedCount}`}
                </span>
              </div>
              <div className="stat-card-icon green">
                <FileText size={24} />
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-card-info">
                <span className="stat-card-label">Người dùng &amp; Reviewer</span>
                <span className="stat-card-value">{summary.totalUsers}</span>
                <span className="stat-card-sub">
                  Tác giả: {summary.totalAuthors} · Reviewer: {summary.totalReviewers}
                </span>
              </div>
              <div className="stat-card-icon purple">
                <Users size={24} />
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-card-info">
                <span className="stat-card-label">Yêu cầu Reviewer chờ duyệt</span>
                <span className="stat-card-value">{summary.pendingReviewerRequests}</span>
                <span className="stat-card-sub">
                  Chủ đề chuyên môn: {summary.totalTopics}
                </span>
              </div>
              <div className="stat-card-icon amber">
                <Clock size={24} />
              </div>
            </div>
          </div>
        ) : (
          <div className="stat-grid-4">
            <div className="stat-card">
              <div className="stat-card-info">
                <span className="stat-card-label">Hội thảo đang mở nộp bài</span>
                <span className="stat-card-value">
                  {conferencesError ? '—' : conferences.filter((c) => c.status === 2).length}
                </span>
              </div>
              <div className="stat-card-icon blue">
                <Calendar size={24} />
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-card-info">
                <span className="stat-card-label">Tổng số bài báo liên quan</span>
                <span className="stat-card-value">{papersError ? '—' : totalPapers}</span>
              </div>
              <div className="stat-card-icon purple">
                <FileText size={24} />
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-card-info">
                <span className="stat-card-label">Đang phản biện</span>
                <span className="stat-card-value">{papersError ? '—' : underReviewCount}</span>
              </div>
              <div className="stat-card-icon amber">
                <Clock size={24} />
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-card-info">
                <span className="stat-card-label">Đã được chấp nhận</span>
                <span className="stat-card-value">{papersError ? '—' : acceptedCount}</span>
              </div>
              <div className="stat-card-icon green">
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
              <p className="text-sm text-slate-500" style={{ padding: '24px 0' }}>
                Chưa có dữ liệu.
              </p>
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
                <p className="text-sm text-slate-500">Chưa có dữ liệu.</p>
              ) : (
                <div className="space-y-2.5">
                  {summary.recentAuditLogs.slice(0, 6).map((log) => (
                    <div
                      key={log.id}
                      className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between gap-3 text-xs"
                    >
                      <div style={{ minWidth: 0 }}>
                        <span className="badge badge-blue" style={{ marginRight: '8px' }}>
                          {log.action}
                        </span>
                        <span className="font-semibold text-slate-800">{log.details || log.entityName}</span>
                      </div>
                      <span className="text-slate-500 tabular-nums whitespace-nowrap">
                        {new Date(log.createdAt).toLocaleDateString('vi-VN')}
                      </span>
                    </div>
                  ))}
                </div>
              )
            ) : conferencesError ? (
              <ErrorStateBlock compact message={conferencesError} onRetry={handleRetry} />
            ) : conferences.length === 0 ? (
              <p className="text-sm text-slate-500">Chưa có dữ liệu.</p>
            ) : (
              <div className="space-y-2.5">
                {conferences.slice(0, 5).map((conf) => (
                  <Link
                    key={conf.id}
                    to={`/conferences/${conf.id}`}
                    className="p-3 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between gap-3"
                    style={{ textDecoration: 'none' }}
                  >
                    <div>
                      <div className="font-semibold text-sm text-slate-900">{conf.title}</div>
                      <div className="text-xs text-slate-500 font-mono-code">{conf.acronym}</div>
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
              <Filter size={14} />
              <span>Quản lý bài nộp</span>
            </Link>
          </div>

          {papersError ? (
            <ErrorStateBlock compact message={papersError} onRetry={handleRetry} />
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
                    <th>NGÀY NỘP</th>
                    <th>HÀNH ĐỘNG</th>
                  </tr>
                </thead>
                <tbody>
                  {papers.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ textAlign: 'center', padding: '32px', color: '#64748b' }}>
                        Chưa có dữ liệu.
                      </td>
                    </tr>
                  ) : (
                    papers.slice(0, 6).map((paper) => (
                      <tr key={paper.id}>
                        <td className="font-mono-code font-semibold text-blue-600">
                          {paper.code}
                        </td>
                        <td style={{ fontWeight: 600, maxWidth: '320px' }}>
                          <Link
                            to={`/submissions/${paper.id}`}
                            className="hover-underline"
                            style={{ color: '#0f172a', textDecoration: 'none' }}
                          >
                            {paper.title}
                          </Link>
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
                        <td className="tabular-nums text-xs text-slate-500">
                          {new Date(paper.createdAt).toLocaleDateString('vi-VN')}
                        </td>
                        <td>
                          <Link to={`/submissions/${paper.id}`} className="link-btn">
                            Xem chi tiết
                          </Link>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
