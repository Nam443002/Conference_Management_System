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
import { DashboardSkeleton } from '../components/ui/LoadingSkeleton'
import { EmptyContentCard } from '../components/EmptyContentCard'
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

  if (loading) {
    return <DashboardSkeleton />
  }

  if (loadError || !report) {
    return (
      <div className="page-container">
        <div className="card">
          {loadError ? (
            <ErrorStateBlock message={loadError} onRetry={handleRetry} />
          ) : (
            <EmptyContentCard
              title="Chưa có dữ liệu báo cáo"
              subtitle="Không tìm thấy số liệu tổng hợp cho phạm vi hội thảo đã chọn."
            />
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
            color: '#16A34A',
          },
          {
            name: `Từ chối (${report.acceptanceStats.rejected})`,
            percentage: report.acceptanceStats.rejectedPercent,
            color: '#DC2626',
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
          aria-label="Lọc báo cáo theo hội thảo"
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
            <span className="stat-card-value tabular-nums">{report.totalConferences}</span>
          </div>
          <div className="stat-card-icon blue" aria-hidden="true">
            <Calendar size={22} />
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-card-info">
            <span className="stat-card-label">Tổng số bài nộp</span>
            <span className="stat-card-value tabular-nums">{report.totalSubmissions}</span>
          </div>
          <div className="stat-card-icon green" aria-hidden="true">
            <FileText size={22} />
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-card-info">
            <span className="stat-card-label">Tổng số Reviewer</span>
            <span className="stat-card-value tabular-nums">{report.totalReviewers}</span>
          </div>
          <div className="stat-card-icon purple" aria-hidden="true">
            <Users size={22} />
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-card-info">
            <span className="stat-card-label">Tỷ lệ chấp nhận</span>
            <span className="stat-card-value tabular-nums">{report.acceptanceStats.acceptedPercent}%</span>
          </div>
          <div className="stat-card-icon amber" aria-hidden="true">
            <Award size={22} />
          </div>
        </div>
      </div>

      <div className="charts-grid-2">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Số bài nộp theo chủ đề</h2>
          </div>
          <BarChart data={topicBars} height={190} badgeOnTop={true} unit="" />
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Tiến độ nộp bài &amp; phản biện theo tháng</h2>
          </div>
          {timelinePoints.length < 2 ? (
            <div className="chart-empty-state" style={{ minHeight: '210px' }}>
              Cần ít nhất 2 mốc thời gian nộp bài để vẽ biểu đồ xu hướng (hiện có {timelinePoints.length} mốc).
            </div>
          ) : (
            <LineChart data={timelinePoints} height={210} />
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Tỷ lệ chấp nhận / từ chối</h2>
          </div>
          <DonutChart
            segments={acceptanceSegments}
            centerNumber={report.acceptanceStats.total}
            centerLabel="Bài nộp"
            size={200}
          />
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Top chủ đề nhiều bài nộp</h2>
          </div>
          <HorizontalBarChart data={topTopicBars} />
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">
            <Award size={18} className="icon-primary" aria-hidden="true" />
            <span>Thống kê Phản biện viên tích cực</span>
          </h2>
        </div>

        {report.topReviewers.length === 0 ? (
          <EmptyContentCard
            title="Chưa có dữ liệu phản biện hoàn tất"
            subtitle="Bảng xếp hạng phản biện viên sẽ xuất hiện khi có phiếu chấm điểm được gửi."
          />
        ) : (
          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th className="table-col-numeric">#</th>
                  <th>PHẢN BIỆN VIÊN</th>
                  <th>EMAIL</th>
                  <th className="table-col-numeric">SỐ BÀI ĐÃ HOÀN TẤT</th>
                  <th className="table-col-numeric">ĐIỂM ĐÁNH GIÁ TB</th>
                </tr>
              </thead>
              <tbody>
                {report.topReviewers.map((rev) => (
                  <tr key={rev.rank}>
                    <td className="table-col-numeric font-semibold">{rev.rank}</td>
                    <td className="activity-row-title">{rev.name}</td>
                    <td className="font-mono-code activity-row-meta">{rev.email}</td>
                    <td className="table-col-numeric">{rev.reviewedCount} bài</td>
                    <td className="table-col-numeric font-semibold">{rev.averageScore}/10</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
