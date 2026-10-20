import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  FileText,
  Tag,
  Clock,
  CheckCircle2,
  Filter,
} from 'lucide-react'
import { TopHeader } from '../layouts/TopHeader'
import { DonutChart } from '../components/charts/DonutChart'
import { BarChart } from '../components/charts/BarChart'
import { conferencesApi } from '../api/conferencesApi'
import { papersApi } from '../api/papersApi'
import type { ConferenceOverview } from '../types/conference'
import type { PaperItem } from '../types/paper'

export const DashboardPage: React.FC = () => {
  const [conference, setConference] = useState<ConferenceOverview | null>(null)
  const [recentPapers, setRecentPapers] = useState<PaperItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [confData, papersData] = await Promise.all([
          conferencesApi.getOverview(),
          papersApi.getAll(),
        ])
        setConference(confData)
        setRecentPapers(papersData.slice(0, 5))
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [])

  if (loading || !conference) {
    return (
      <>
        <TopHeader
          title="Tổng quan hội thảo ICSE 2026"
          subtitle="Hệ thống quản lý khoa học tích hợp AI hỗ trợ phân loại."
        />
        <div className="page-container" style={{ textAlign: 'center', padding: '60px' }}>
          <p style={{ color: '#64748b' }}>Đang nạp dữ liệu bảng điều khiển...</p>
        </div>
      </>
    )
  }

  const topicSegments = (conference.topicDistribution || []).map((item) => ({
    name: item.name,
    percentage: item.percentage,
    color: item.color || '#2563eb',
  }))

  const weeklyBars = (conference.weeklyProgress || []).map((item) => ({
    label: item.week,
    value: item.count,
    displayValue: `${item.count} bài`,
  }))

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Mới':
      case 'Mới nộp':
        return <span className="badge badge-blue">Mới</span>
      case 'Đang xử lý':
        return <span className="badge badge-amber">Đang xử lý</span>
      case 'Hoàn tất':
      case 'Đã gán phản biện':
        return <span className="badge badge-green">Hoàn tất</span>
      default:
        return <span className="badge badge-gray">{status}</span>
    }
  }

  return (
    <>
      <TopHeader
        title={conference.name}
        subtitle={conference.description}
      />

      <div className="page-container">
        {/* 4 Stat Cards */}
        <div className="stat-grid-4">
          <div className="stat-card">
            <div className="stat-card-info">
              <span className="stat-card-label">Tổng số bài nộp</span>
              <span className="stat-card-value">{conference.totalSubmissions}</span>
            </div>
            <div className="stat-card-icon blue">
              <FileText size={24} />
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-card-info">
              <span className="stat-card-label">Đã phân loại AI</span>
              <span className="stat-card-value">{conference.aiClassified}</span>
            </div>
            <div className="stat-card-icon blue">
              <Tag size={24} />
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-card-info">
              <span className="stat-card-label">Đang chờ phản biện</span>
              <span className="stat-card-value">{conference.pendingReview}</span>
            </div>
            <div className="stat-card-icon amber">
              <Clock size={24} />
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-card-info">
              <span className="stat-card-label">Đã hoàn tất phản biện</span>
              <span className="stat-card-value">{conference.completedReview}</span>
            </div>
            <div className="stat-card-icon green">
              <CheckCircle2 size={24} />
            </div>
          </div>
        </div>

        {/* Charts Row */}
        <div className="charts-grid-2">
          {/* Donut Chart */}
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Phân loại chủ đề theo AI</h2>
            </div>
            <DonutChart
              segments={topicSegments}
              centerNumber={conference.totalSubmissions}
              centerLabel="BÀI NỘP"
              size={210}
            />
          </div>

          {/* Bar Chart */}
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Tiến độ phản biện theo tuần</h2>
            </div>
            <BarChart data={weeklyBars} height={190} unit="bài" />
          </div>
        </div>

        {/* Recent Submissions Table */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Bài nộp gần đây</h2>
            <Link to="/submissions" className="btn btn-secondary btn-sm">
              <Filter size={14} />
              <span>Lọc bài nộp</span>
            </Link>
          </div>

          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>TÊN BÀI BÁO</th>
                  <th>TÁC GIẢ</th>
                  <th>CHỦ ĐỀ AI GÁN</th>
                  <th>TRẠNG THÁI</th>
                  <th>NGÀY NỘP</th>
                  <th>HÀNH ĐỘNG</th>
                </tr>
              </thead>
              <tbody>
                {recentPapers.map((paper, idx) => (
                  <tr key={paper.id || idx}>
                    <td style={{ fontWeight: 600, maxWidth: '320px' }}>
                      <Link
                        to={`/submissions/${paper.id}`}
                        style={{ color: '#0f172a', textDecoration: 'none' }}
                        className="hover-underline"
                      >
                        {paper.title.length > 44 ? `${paper.title.slice(0, 44)}...` : paper.title}
                      </Link>
                    </td>
                    <td style={{ color: '#475569', fontSize: '13px' }}>
                      {typeof paper.authors === 'string'
                        ? paper.authors.length > 25
                          ? `${paper.authors.slice(0, 25)}...`
                          : paper.authors
                        : paper.authors.join(', ')}
                    </td>
                    <td>
                      <span className="badge badge-blue">
                        {paper.topics[0] || 'Trí tuệ nhân tạo'}
                      </span>
                    </td>
                    <td>{getStatusBadge(paper.status)}</td>
                    <td style={{ color: '#64748b', fontSize: '12px' }}>{paper.submissionDate}</td>
                    <td>
                      <Link to={`/submissions/${paper.id}`} className="link-btn">
                        Xem chi tiết
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  )
}
