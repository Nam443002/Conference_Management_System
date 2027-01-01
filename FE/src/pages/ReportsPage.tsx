import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Award, Calendar, FileText, Users } from 'lucide-react'
import { conferencesApi, type ConferenceDto } from '../api/conferencesApi'
import { reportsApi, type BackendReportSummaryDto } from '../api/reportsApi'
import { BarChart } from '../components/charts/BarChart'
import { DonutChart } from '../components/charts/DonutChart'
import { HorizontalBarChart } from '../components/charts/HorizontalBarChart'
import { LineChart } from '../components/charts/LineChart'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../components/ui/ToastProvider'
import { ErrorStateBlock } from '../components/ui/ErrorStateBlock'
import { getApiErrorMessage } from '../types/apiResponse'

export const ReportsPage: React.FC = () => {
  const { user } = useAuth()
  const toast = useToast()

  const isAdmin = (user?.roles ?? []).includes('Administrator')

  const [report, setReport] = useState<BackendReportSummaryDto | null>(null)
  const [conferences, setConferences] = useState<ConferenceDto[]>([])
  const [selectedConferenceId, setSelectedConferenceId] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const requestSeqRef = useRef(0)

  const loadReport = useCallback(async () => {
    const seq = ++requestSeqRef.current
    const [summaryRes, confRes] = await Promise.allSettled([
      reportsApi.getSummaryReport(selectedConferenceId || undefined),
      conferencesApi.getAll(),
    ])

    if (seq !== requestSeqRef.current) return

    if (confRes.status === 'fulfilled') {
      const visible = isAdmin
        ? confRes.value
        : confRes.value.filter((c) => c.createdBy === user?.id)
      setConferences(visible)
    }

    if (summaryRes.status === 'fulfilled') {
      setReport(summaryRes.value)
      setLoadError(null)
    } else {
      const msg = getApiErrorMessage(summaryRes.reason)
      setLoadError(msg)
      toast.error(msg)
    }

    setLoading(false)
  }, [isAdmin, selectedConferenceId, toast, user?.id])

  const handleRetry = () => {
    setLoading(true)
    setLoadError(null)
    void loadReport()
  }

  useEffect(() => {
    let active = true
    void Promise.resolve().then(() => {
      if (active) void loadReport()
    })
    return () => {
      active = false
    }
  }, [loadReport])

  if (loading || loadError || !report) {
    return (
      <div className="page-container">
        <div className="card" style={{ padding: '48px', textAlign: 'center' }}>
          {loading ? (
            <p style={{ color: '#64748b' }}>Đang tổng hợp báo cáo từ dữ liệu thực tế...</p>
          ) : loadError ? (
            <ErrorStateBlock message={loadError} onRetry={handleRetry} />
          ) : (
            <p style={{ color: '#64748b' }}>Chưa có dữ liệu.</p>
          )}
        </div>
      </div>
    )
  }

  const acceptanceSegments =
    report.acceptanceStats.total === 0
      ? []
      : [
          {
            name: `Chấp nhận (${report.acceptanceStats.accepted})`,
            percentage: report.acceptanceStats.acceptedPercent,
            color: '#10B981',
          },
          {
            name: `Từ chối (${report.acceptanceStats.rejected})`,
            percentage: report.acceptanceStats.rejectedPercent,
            color: '#E11D48',
          },
          {
            name: `Đang xét / Khác (${report.acceptanceStats.pending})`,
            percentage: report.acceptanceStats.pendingPercent,
            color: '#F59E0B',
          },
        ].filter((s) => s.percentage > 0)

  const topicBars = report.topicDistribution.map((t) => ({
    label: t.topic,
    value: t.count,
    displayValue: `${t.count}`,
  }))

  const timelinePoints = report.timelineProgress.map((p) => ({
    label: p.month,
    val1: p.submittedCount,
    val2: p.reviewedCount,
  }))

  const topTopicBars = report.topicDistribution.slice(0, 5).map((t) => ({
    label: t.topic,
    value: t.count,
  }))

  return (
    <div className="page-container">
      <div className="view-header-bar">
        <div>
          <h1 className="view-title-main">Báo cáo Thống kê Hội thảo</h1>
          <p className="view-sub-text">Phạm vi dữ liệu thực tế: {report.scopeName}</p>
        </div>

        <select
          value={selectedConferenceId}
          onChange={(e) => setSelectedConferenceId(e.target.value)}
          className="filter-select-craft"
        >
          <option value="">Toàn bộ hội thảo trong phạm vi</option>
          {conferences.map((c) => (
            <option key={c.id} value={c.id}>
              {c.acronym} – {c.title}
            </option>
          ))}
        </select>
      </div>

      <div className="stat-grid-4">
        <div className="stat-card">
          <div className="stat-card-info">
            <span className="stat-card-label">Số hội thảo</span>
            <span className="stat-card-value">{report.totalConferences}</span>
          </div>
          <div className="stat-card-icon blue">
            <Calendar size={22} />
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-card-info">
            <span className="stat-card-label">Tổng số bài nộp</span>
            <span className="stat-card-value">{report.totalSubmissions}</span>
          </div>
          <div className="stat-card-icon green">
            <FileText size={22} />
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-card-info">
            <span className="stat-card-label">Tổng số Reviewer</span>
            <span className="stat-card-value">{report.totalReviewers}</span>
          </div>
          <div className="stat-card-icon purple">
            <Users size={22} />
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-card-info">
            <span className="stat-card-label">Tỷ lệ chấp nhận</span>
            <span className="stat-card-value">{report.acceptanceStats.acceptedPercent}%</span>
          </div>
          <div className="stat-card-icon amber">
            <Award size={22} />
          </div>
        </div>
      </div>

      <div className="charts-grid-2">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Số bài nộp theo chủ đề</h2>
          </div>
          {topicBars.length === 0 ? (
            <p className="text-sm text-slate-500">Chưa có dữ liệu bài nộp theo chủ đề.</p>
          ) : (
            <BarChart data={topicBars} height={190} badgeOnTop={true} unit="" />
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Tiến độ nộp bài &amp; phản biện theo tháng</h2>
          </div>
          {timelinePoints.length < 2 ? (
            <p className="text-sm text-slate-500">
              Cần ít nhất 2 mốc thời gian nộp bài để vẽ biểu đồ xu hướng (hiện có {timelinePoints.length} mốc).
            </p>
          ) : (
            <LineChart data={timelinePoints} height={210} />
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Tỷ lệ chấp nhận / từ chối</h2>
          </div>
          {acceptanceSegments.length === 0 ? (
            <p className="text-sm text-slate-500">Chưa có bài báo nào để thống kê.</p>
          ) : (
            <DonutChart
              segments={acceptanceSegments}
              centerNumber={report.acceptanceStats.total}
              centerLabel="Bài nộp"
              size={200}
            />
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Top chủ đề nhiều bài nộp</h2>
          </div>
          {topTopicBars.length === 0 ? (
            <p className="text-sm text-slate-500">Chưa có dữ liệu.</p>
          ) : (
            <HorizontalBarChart data={topTopicBars} />
          )}
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">
            <Award size={18} color="var(--primary)" />
            <span>Thống kê Phản biện viên tích cực</span>
          </h2>
        </div>

        <div className="table-container">
          <table className="custom-table">
            <thead>
              <tr>
                <th>#</th>
                <th>PHẢN BIỆN VIÊN</th>
                <th>EMAIL</th>
                <th>SỐ BÀI ĐÃ HOÀN TẤT</th>
                <th>ĐIỂM ĐÁNH GIÁ TB</th>
              </tr>
            </thead>
            <tbody>
              {report.topReviewers.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', color: '#64748b' }}>
                    Chưa có bài phản biện nào hoàn tất.
                  </td>
                </tr>
              ) : (
                report.topReviewers.map((rev) => (
                  <tr key={rev.rank}>
                    <td className="tabular-nums font-semibold">{rev.rank}</td>
                    <td style={{ fontWeight: 600 }}>{rev.name}</td>
                    <td className="font-mono-code text-xs text-slate-600">{rev.email}</td>
                    <td className="tabular-nums">{rev.reviewedCount} bài</td>
                    <td className="tabular-nums font-semibold">{rev.averageScore}/10</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
