import React, { useEffect, useState } from 'react'
import {
  FileText,
  FileSpreadsheet,
  Sparkles,
  RotateCw,
  Sliders,
  CheckCircle2,
  Award,
  Check,
} from 'lucide-react'
import { reportsApi } from '../api/reportsApi'
import type { ReportData } from '../types/report'
import { BarChart } from '../components/charts/BarChart'
import { LineChart } from '../components/charts/LineChart'
import { DonutChart } from '../components/charts/DonutChart'
import { HorizontalBarChart } from '../components/charts/HorizontalBarChart'

export const ReportsPage: React.FC = () => {
  const [report, setReport] = useState<ReportData | null>(null)
  const [selectedConference, setSelectedConference] = useState('all')
  const [isGenerating, setIsGenerating] = useState(false)
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  useEffect(() => {
    const fetchReport = async () => {
      const data = await reportsApi.getSummaryReport()
      setReport(data)
    }
    fetchReport()
  }, [])

  const showToast = (msg: string) => {
    setToastMessage(msg)
    setTimeout(() => setToastMessage(null), 3000)
  }

  const handleRegenerate = async () => {
    setIsGenerating(true)
    setTimeout(() => {
      setIsGenerating(false)
      showToast('Đã tổng hợp lại toàn bộ phân tích dữ liệu AI cho ICSE 2026!')
    }, 1200)
  }

  if (!report) {
    return (
      <div className="page-container" style={{ padding: '60px', textAlign: 'center' }}>
        <p style={{ color: '#64748b' }}>Đang nạp dữ liệu phân tích báo cáo...</p>
      </div>
    )
  }

  // Acceptance segments
  const acceptanceSegments = report?.acceptanceStats
    ? [
        {
          name: `Chấp nhận (${report.acceptanceStats.acceptedPercent}%)`,
          percentage: report.acceptanceStats.acceptedPercent,
          color: '#10b981',
          count: report.acceptanceStats.accepted,
        },
        {
          name: `Từ chối (${report.acceptanceStats.rejectedPercent}%)`,
          percentage: report.acceptanceStats.rejectedPercent,
          color: '#ef4444',
          count: report.acceptanceStats.rejected,
        },
        {
          name: `Đang xét (${report.acceptanceStats.pendingPercent}%)`,
          percentage: report.acceptanceStats.pendingPercent,
          color: '#f59e0b',
          count: report.acceptanceStats.pending,
        },
      ]
    : []

  // Track bar items
  const trackBars = (report?.topicDistribution || []).map((t) => ({
    label: t.topic,
    value: t.count,
    displayValue: `${t.count}`,
  }))

  // Timeline line data
  const timelinePoints = (report?.timelineProgress || []).map((p) => ({
    label: p.month,
    val1: p.submittedCount,
    val2: p.reviewedCount,
  }))

  // Top 5 topics
  const topTopicsData = (report?.topTopics || []).map((t) => ({
    label: t.topic,
    value: t.count,
  }))

  return (
    <div style={{ backgroundColor: '#f8fafc', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Toast Alert */}
      {toastMessage && (
        <div
          style={{
            position: 'fixed',
            top: '20px',
            right: '24px',
            backgroundColor: '#1e293b',
            color: '#ffffff',
            padding: '12px 20px',
            borderRadius: '8px',
            boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
            zIndex: 1000,
            fontSize: '14px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <Check size={16} color="#34d399" />
          <span>{toastMessage}</span>
        </div>
      )}

      <div className="page-container">
        {/* Header matching Screenshot 6 */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <h1 style={{ fontSize: '24px', fontWeight: 700, color: '#0f172a' }}>
              {report.conferenceName}
            </h1>
            <select
              value={selectedConference}
              onChange={(e) => setSelectedConference(e.target.value)}
              style={{
                padding: '6px 12px',
                border: '1px solid #e2e8f0',
                borderRadius: '8px',
                fontSize: '13px',
                color: '#475569',
                backgroundColor: '#ffffff',
                cursor: 'pointer',
              }}
            >
              <option value="all">Toàn bộ hội thảo</option>
              <option value="icse-main">ICSE Main Track</option>
              <option value="ai-track">AI & ML Track</option>
            </select>
          </div>

          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              onClick={() => showToast('Bắt đầu kết xuất báo cáo tổng hợp PDF...')}
              className="btn btn-secondary btn-sm"
            >
              <FileText size={15} />
              <span>Xuất PDF</span>
            </button>
            <button
              onClick={() => showToast('Bắt đầu tải file dữ liệu báo cáo Excel...')}
              className="btn btn-secondary btn-sm"
            >
              <FileSpreadsheet size={15} />
              <span>Xuất Excel</span>
            </button>
          </div>
        </div>

        {/* AI Executive Summary Card */}
        <div
          className="card"
          style={{
            border: '1.5px solid #bfdbfe',
            backgroundColor: '#ffffff',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              color: '#2563eb',
              fontWeight: 600,
              fontSize: '15px',
              marginBottom: '12px',
            }}
          >
            <Sparkles size={18} />
            <span>Tóm tắt tổng quan do AI tổng hợp</span>
          </div>

          <p style={{ fontSize: '13px', lineHeight: 1.7, color: '#334155' }}>
            {report.aiSummary}
          </p>

          <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
            <button
              onClick={handleRegenerate}
              disabled={isGenerating}
              className="btn btn-secondary btn-sm"
            >
              <RotateCw size={13} className={isGenerating ? 'spin' : ''} />
              <span>{isGenerating ? 'Đang phân tích...' : 'Tạo lại báo cáo'}</span>
            </button>
            <button
              onClick={() => showToast('Mở thanh điều chỉnh độ dài & mức chi tiết của bản tóm tắt AI')}
              className="btn btn-secondary btn-sm"
            >
              <Sliders size={13} />
              <span>Tùy chỉnh độ dài</span>
            </button>
          </div>
        </div>

        {/* 2x2 Charts Grid */}
        <div className="charts-grid-2">
          {/* Chart 1: Bar chart track/topic */}
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Số bài nộp theo track/chủ đề</h2>
            </div>
            <BarChart data={trackBars} height={190} badgeOnTop={true} unit="" />
          </div>

          {/* Chart 2: Timeline progress line chart */}
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Tiến độ nộp bài & phản biện theo thời gian</h2>
            </div>
            <LineChart data={timelinePoints} height={210} />
          </div>

          {/* Chart 3: Acceptance Donut Chart */}
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Tỷ lệ chấp nhận/từ chối bài báo</h2>
            </div>
            <DonutChart
              segments={acceptanceSegments}
              centerNumber={report.acceptanceStats.total}
              centerLabel="Bài nộp"
              size={200}
            />
          </div>

          {/* Chart 4: Top 5 Topics Horizontal Bar Chart */}
          <div className="card">
            <div className="card-header">
              <h2 className="card-title" style={{ color: '#2563eb' }}>
                <Sparkles size={16} />
                <span>Top 5 chủ đề phổ biến nhất (AI phân loại)</span>
              </h2>
            </div>
            <HorizontalBarChart data={topTopicsData} />
          </div>
        </div>

        {/* Top Active Reviewers */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <Award size={18} color="#2563eb" />
              <span>Top phản biện tích cực nhất</span>
            </h2>
          </div>

          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th style={{ width: '50px' }}>#</th>
                  <th>TÊN PHẢN BIỆN</th>
                  <th>SỐ BÀI ĐÃ REVIEW</th>
                  <th>THỜI GIAN PHẢN HỒI TB</th>
                  <th>ĐIỂM ĐÁNH GIÁ</th>
                </tr>
              </thead>
              <tbody>
                {report.topReviewers.map((rev) => (
                  <tr key={rev.rank}>
                    <td style={{ color: '#64748b', fontWeight: 600 }}>{rev.rank}</td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <img
                          src={rev.avatar}
                          alt={rev.name}
                          style={{ width: '32px', height: '32px', borderRadius: '50%', objectFit: 'cover' }}
                        />
                        <span style={{ fontWeight: 600, color: '#0f172a' }}>{rev.name}</span>
                      </div>
                    </td>
                    <td>{rev.reviewedCount} bài</td>
                    <td style={{ color: '#64748b' }}>{rev.avgResponseDays} ngày</td>
                    <td style={{ fontWeight: 600, color: '#f59e0b' }}>⭐ {rev.rating}/5.0</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* AI Recommendations Card */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title" style={{ color: '#2563eb' }}>
              <Sparkles size={18} />
              <span>Nhận xét & khuyến nghị từ AI</span>
            </h2>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {report.aiRecommendations.map((rec, idx) => (
              <div
                key={idx}
                style={{
                  backgroundColor: '#eff6ff',
                  border: '1px solid #dbeafe',
                  borderRadius: '10px',
                  padding: '14px 16px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  fontSize: '13px',
                  color: '#1e3a8a',
                }}
              >
                <CheckCircle2 size={18} color="#2563eb" style={{ flexShrink: 0 }} />
                <span>{rec}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
