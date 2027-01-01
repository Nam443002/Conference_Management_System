import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus } from 'lucide-react'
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

const PIPELINE_STAGES = [
  { code: 1, index: '01', label: 'Mới nộp', color: '#2C5282' },
  { code: 2, index: '02', label: 'Đang phản biện', color: '#9A6312' },
  { code: 3, index: '03', label: 'Cần chỉnh sửa', color: '#B8532A' },
  { code: 4, index: '04', label: 'Chấp nhận', color: '#144E38' },
  { code: 5, index: '05', label: 'Từ chối', color: '#9B2435' },
] as const

export const DashboardPage: React.FC = () => {
  const { user } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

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

    if (summaryRes.status === 'fulfilled') {
      setSummary(summaryRes.value)
      setSummaryError(null)
    } else {
      const msg = getApiErrorMessage(summaryRes.reason)
      setSummaryError(msg)
      firstError = firstError ?? msg
    }

    setLoading(false)
    if (firstError) toast.error(firstError)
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

  const todayLabel = new Date()
    .toLocaleDateString('vi-VN', {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    })
    .toUpperCase()

  const rolePrefix = isManager
    ? userRoles.includes('Administrator')
      ? 'QUẢN TRỊ HỆ THỐNG'
      : 'BAN TỔ CHỨC HỘI THẢO'
    : isReviewer
      ? 'TÁC GIẢ & PHẢN BIỆN'
      : 'CỔNG NGHIÊN CỨU'

  if (loading) {
    return (
      <div className="page-container" style={{ textAlign: 'center', padding: '72px 24px' }}>
        <p style={{ color: 'var(--text-muted)', fontSize: '13.5px' }}>
          Đang nạp dữ liệu bảng điều khiển...
        </p>
      </div>
    )
  }

  const totalPapers = papers.length
  const underReviewCount = papers.filter((p) => p.status === 2).length
  const acceptedCount = papers.filter((p) => p.status === 4).length

  const kpiCells =
    isManager && summary
      ? [
          {
            label: 'TỔNG SỐ HỘI THẢO',
            value: String(summary.totalConferences),
            sub: `Đang mở: ${summary.openConferences} · Phản biện: ${summary.underReviewConferences}`,
          },
          {
            label: 'TỔNG SỐ BÀI NỘP',
            value: papersError ? '—' : String(totalPapers),
            sub: papersError
              ? 'Lỗi tải bài nộp'
              : `Đang phản biện: ${underReviewCount} · Chấp nhận: ${acceptedCount}`,
          },
          {
            label: 'NGƯỜI DÙNG & REVIEWER',
            value: String(summary.totalUsers),
            sub: `Tác giả: ${summary.totalAuthors} · Reviewer: ${summary.totalReviewers}`,
          },
          {
            label: 'YÊU CẦU REVIEWER CHỜ DUYỆT',
            value: String(summary.pendingReviewerRequests),
            sub: `Chủ đề chuyên môn: ${summary.totalTopics}`,
          },
        ]
      : [
          {
            label: 'HỘI THẢO ĐANG MỞ NỘP',
            value: conferencesError
              ? '—'
              : String(conferences.filter((c) => c.status === 2).length),
            sub: 'Sẵn sàng tiếp nhận bản thảo mới',
          },
          {
            label: 'TỔNG SỐ BÀI BÁO LIÊN QUAN',
            value: papersError ? '—' : String(totalPapers),
            sub: 'Bản thảo của bạn & phân công',
          },
          {
            label: 'ĐANG PHẢN BIỆN',
            value: papersError ? '—' : String(underReviewCount),
            sub: 'Trong quy trình phản biện kín',
          },
          {
            label: 'ĐÃ ĐƯỢC CHẤP NHẬN',
            value: papersError ? '—' : String(acceptedCount),
            sub: 'Sẵn sàng hoàn thiện kỷ yếu',
          },
        ]

  return (
    <div className="page-container swiss-page">
      {/* Editorial Page Masthead */}
      <section className="swiss-page-masthead">
        <div>
          <div className="swiss-kicker">
            {rolePrefix} · {todayLabel}
          </div>
          <h1 className="swiss-h1">Xin chào, {user?.fullName || 'bạn'}</h1>
          <p className="view-sub-text">
            {isManager && summary
              ? `${summary.totalConferences} hội thảo đang vận hành, ${papersError ? '—' : totalPapers} bản thảo đã tiếp nhận và ${summary.pendingReviewerRequests} hồ sơ Reviewer đang chờ phê duyệt.`
              : isReviewer
                ? 'Theo dõi hội thảo đang mở, bản thảo của bạn và các bài được phân công phản biện.'
                : 'Theo dõi hội thảo đang mở và danh mục bản thảo khoa học của bạn.'}
          </p>
        </div>

        <div className="view-header-actions">
          <Link to="/submissions" className="btn btn-secondary">
            Danh mục bài nộp
          </Link>
          <Link to="/submissions" className="btn btn-primary">
            <Plus size={15} />
            <span>Nộp bài báo mới</span>
          </Link>
        </div>
      </section>

      {/* Unified 4-Column KPI Band */}
      <section className="swiss-kpi-band" aria-label="Chỉ số tổng quan">
        {kpiCells.map((cell) => (
          <div key={cell.label} className="swiss-kpi-cell">
            <div className="swiss-kpi-label">{cell.label}</div>
            <div className="swiss-kpi-value">{cell.value}</div>
            <div className="swiss-kpi-sub">{cell.sub}</div>
          </div>
        ))}
      </section>

      {/* 5-Stage Manuscript Pipeline Strip */}
      <section className="swiss-pipeline-section" aria-label="Tiến trình xét duyệt bản thảo">
        <div className="swiss-pipeline-header">
          <span className="swiss-section-label">
            TIẾN TRÌNH XÉT DUYỆT BẢN THẢO · 5 GIAI ĐOẠN
          </span>
          <span className="text-xs text-slate-500">
            Chọn giai đoạn để lọc danh mục bài nộp
          </span>
        </div>

        <div className="swiss-pipeline-panel">
          <div className="swiss-pipeline-bar" aria-hidden="true">
            {PIPELINE_STAGES.map((st) => {
              const count = papers.filter((p) => p.status === st.code).length
              const widthPct = totalPapers > 0 ? (count / totalPapers) * 100 : 20
              return (
                <div
                  key={st.code}
                  style={{
                    width: `${widthPct}%`,
                    backgroundColor: st.color,
                    height: '100%',
                  }}
                />
              )
            })}
          </div>

          <div className="swiss-pipeline-grid">
            {PIPELINE_STAGES.map((st) => {
              const count = papers.filter((p) => p.status === st.code).length
              const pct = totalPapers > 0 ? Math.round((count / totalPapers) * 100) : 0
              return (
                <button
                  key={st.code}
                  type="button"
                  className="swiss-stage-cell"
                  onClick={() => navigate(`/submissions?status=${st.code}`)}
                >
                  <div className="swiss-stage-top">
                    <span>{st.index}</span>
                    <span>{pct}%</span>
                  </div>
                  <div className="swiss-stage-name">
                    <span
                      className="badge-dot"
                      style={{ backgroundColor: st.color }}
                      aria-hidden="true"
                    />
                    <span>{st.label}</span>
                  </div>
                  <div className="swiss-stage-count-row">
                    <span className="swiss-stage-count">{papersError ? '—' : count}</span>
                    <span className="swiss-stage-unit">bản thảo</span>
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      </section>

      {/* 2-Column Split: Recent Manuscripts + Audit Log / Open Conferences */}
      <div className="swiss-dash-split">
        <section className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="swiss-card-bar">
            <span className="swiss-section-label">BẢN THẢO GẦN ĐÂY</span>
            <Link to="/submissions" className="swiss-text-link">
              Xem toàn bộ →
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
                    <th>TIÊU ĐỀ BẢN THẢO</th>
                    <th>HỘI THẢO</th>
                    <th>TRẠNG THÁI</th>
                    <th>NGÀY NỘP</th>
                  </tr>
                </thead>
                <tbody>
                  {papers.length === 0 ? (
                    <tr>
                      <td colSpan={5} style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                        Chưa có dữ liệu.
                      </td>
                    </tr>
                  ) : (
                    papers.slice(0, 5).map((paper) => (
                      <tr key={paper.id}>
                        <td className="font-mono-code" style={{ whiteSpace: 'nowrap' }}>
                          <Link to={`/submissions/${paper.id}`} className="table-code-link">
                            {paper.code}
                          </Link>
                        </td>
                        <td style={{ maxWidth: '320px' }}>
                          <Link
                            to={`/submissions/${paper.id}`}
                            className="hover-underline table-serif-title"
                          >
                            {paper.title}
                          </Link>
                        </td>
                        <td>
                          <span className="conf-pill">{paper.conferenceAcronym}</span>
                        </td>
                        <td>
                          <PaperStatusBadge status={paper.status} />
                        </td>
                        <td className="font-mono-code text-xs text-slate-500">
                          {new Date(paper.createdAt).toLocaleDateString('vi-VN')}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="swiss-card-bar">
            <span className="swiss-section-label">
              {isManager ? 'NHẬT KÝ KIỂM TOÁN (AUDIT LOG)' : 'HỘI THẢO ĐANG MỞ'}
            </span>
            <Link to={isManager ? '/audit-logs' : '/conferences'} className="swiss-text-link">
              {isManager
                ? `${summary?.recentAuditLogs.length ?? 0} mục mới`
                : `${conferences.length} hội thảo`}
            </Link>
          </div>

          {isManager ? (
            summaryError ? (
              <ErrorStateBlock compact message={summaryError} onRetry={handleRetry} />
            ) : !summary || summary.recentAuditLogs.length === 0 ? (
              <p className="text-xs text-slate-500" style={{ padding: '20px' }}>
                Chưa có dữ liệu.
              </p>
            ) : (
              <div className="activity-list">
                {summary.recentAuditLogs.slice(0, 6).map((log) => (
                  <div key={log.id} className="activity-row activity-row--stack">
                    <div className="flex items-center justify-between gap-2 w-full">
                      <span className="conf-pill">{log.action}</span>
                      <span className="font-mono-code text-xs text-slate-500">
                        {new Date(log.createdAt).toLocaleDateString('vi-VN')}
                      </span>
                    </div>
                    <span className="text-xs text-slate-700 leading-relaxed">
                      {log.details || log.entityName}
                    </span>
                  </div>
                ))}
              </div>
            )
          ) : conferencesError ? (
            <ErrorStateBlock compact message={conferencesError} onRetry={handleRetry} />
          ) : conferences.length === 0 ? (
            <p className="text-xs text-slate-500" style={{ padding: '20px' }}>
              Chưa có dữ liệu.
            </p>
          ) : (
            <div className="activity-list">
              {conferences.slice(0, 5).map((conf) => (
                <Link
                  key={conf.id}
                  to={`/conferences/${conf.id}`}
                  className="activity-row activity-row--link activity-row--stack"
                >
                  <div className="flex items-center justify-between gap-2 w-full">
                    <span className="conf-pill">{conf.acronym}</span>
                    <span className="text-xs font-semibold" style={{ color: 'var(--primary)' }}>
                      Chi tiết →
                    </span>
                  </div>
                  <div className="font-semibold text-xs text-slate-900">{conf.title}</div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
