import React, { useEffect, useState } from 'react'
import {
  Users,
  Activity,
  FileText,
  MessageSquare,
  Search,
  LayoutGrid,
  List,
  Plus,
  Star,
  MoreHorizontal,
  X,
  Check,
} from 'lucide-react'
import { reviewsApi } from '../api/reviewsApi'
import type { ReviewerItem, ReviewerStats } from '../types/reviewer'

export const ReviewersPage: React.FC = () => {
  const [reviewers, setReviewers] = useState<ReviewerItem[]>([])
  const [stats, setStats] = useState<ReviewerStats | null>(null)
  const [search, setSearch] = useState('')
  const [expertiseFilter, setExpertiseFilter] = useState('Tất cả')
  const [loadFilter, setLoadFilter] = useState('Còn chỗ')
  const [statusFilter, setStatusFilter] = useState('Tất cả')
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid')
  const [showInviteModal, setShowInviteModal] = useState(false)
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  // New reviewer invite state
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteName, setInviteName] = useState('')
  const [inviteExpertise, setInviteExpertise] = useState('Deep Learning')

  useEffect(() => {
    const fetchReviewers = async () => {
      const [list, s] = await Promise.all([
        reviewsApi.getAllReviewers({
          search,
          expertise: expertiseFilter,
          loadStatus: loadFilter,
          status: statusFilter,
        }),
        reviewsApi.getStats(),
      ])
      setReviewers(list)
      setStats(s)
    }
    fetchReviewers()
  }, [search, expertiseFilter, loadFilter, statusFilter])

  const showToast = (msg: string) => {
    setToastMessage(msg)
    setTimeout(() => setToastMessage(null), 3000)
  }

  const handleSendInvite = (e: React.FormEvent) => {
    e.preventDefault()
    showToast(`Đã gửi lời mời tham gia hội đồng phản biện tới ${inviteName} (${inviteEmail})!`)
    setShowInviteModal(false)
    setInviteEmail('')
    setInviteName('')
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Đã nhận lời':
        return <span className="badge badge-green">Đã nhận lời</span>
      case 'Chờ phản hồi':
        return <span className="badge badge-amber">Chờ phản hồi</span>
      case 'Từ chối':
        return <span className="badge badge-red">Từ chối</span>
      default:
        return <span className="badge badge-gray">{status}</span>
    }
  }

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

      {/* Subnav matching Screenshot 4 */}
      <div
        style={{
          backgroundColor: '#ffffff',
          borderBottom: '1px solid #e2e8f0',
          padding: '14px 36px',
          display: 'flex',
          alignItems: 'center',
          gap: '24px',
          fontSize: '13px',
        }}
      >
        <span style={{ fontWeight: 700, color: '#2563eb' }}>ScientificConf AI</span>
        <span style={{ color: '#0f172a', fontWeight: 600 }}>Quản lý phản biện</span>
        <span style={{ color: '#64748b' }}>Bài báo khoa học</span>
        <span style={{ color: '#64748b' }}>Hội đồng chuyên môn</span>
      </div>

      <div className="page-container">
        {/* Header and Invite Action */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
          <div>
            <h1 style={{ fontSize: '24px', fontWeight: 700, color: '#0f172a' }}>Danh sách phản biện</h1>
            <p style={{ fontSize: '13px', color: '#64748b', marginTop: '2px' }}>
              Hệ thống quản lý và phân công phản biện Hội nghị Khoa học AI
            </p>
          </div>

          <button
            onClick={() => setShowInviteModal(true)}
            className="btn btn-primary"
            style={{ padding: '9px 18px' }}
          >
            <Plus size={16} />
            <span>Mời phản biện mới</span>
          </button>
        </div>

        {/* 4 Stat Cards */}
        {stats && (
          <div className="stat-grid-4">
            <div className="stat-card">
              <div className="stat-card-info">
                <span className="stat-card-label" style={{ textTransform: 'uppercase', fontSize: '11px', letterSpacing: '0.5px' }}>
                  Tổng số phản biện
                </span>
                <span className="stat-card-value">{stats.totalReviewers}</span>
                <span className="stat-card-sub">Nhà khoa học trong hệ thống</span>
              </div>
              <div className="stat-card-icon blue">
                <Users size={22} />
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-card-info">
                <span className="stat-card-label" style={{ textTransform: 'uppercase', fontSize: '11px', letterSpacing: '0.5px' }}>
                  Đang hoạt động
                </span>
                <span className="stat-card-value">{stats.activeReviewers}</span>
                <span className="stat-card-sub">Đang tham gia chấm bài</span>
              </div>
              <div className="stat-card-icon blue">
                <Activity size={22} />
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-card-info">
                <span className="stat-card-label" style={{ textTransform: 'uppercase', fontSize: '11px', letterSpacing: '0.5px' }}>
                  Trung bình bài/người
                </span>
                <span className="stat-card-value">{stats.avgPapersPerReviewer}</span>
                <span className="stat-card-sub">Mức độ phân bổ tải tối ưu</span>
              </div>
              <div className="stat-card-icon blue">
                <FileText size={22} />
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-card-info">
                <span className="stat-card-label" style={{ textTransform: 'uppercase', fontSize: '11px', letterSpacing: '0.5px' }}>
                  Tỷ lệ phản hồi
                </span>
                <span className="stat-card-value">{stats.responseRate}%</span>
                <span className="stat-card-sub" style={{ color: '#059669', fontWeight: 500 }}>
                  +{stats.responseRateDiff}% so với kỳ hội nghị trước
                </span>
              </div>
              <div className="stat-card-icon blue">
                <MessageSquare size={22} />
              </div>
            </div>
          </div>
        )}

        {/* Filter and View Toggle Toolbar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', minWidth: '240px', flex: '1 1 240px' }}>
              <Search
                size={16}
                style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }}
              />
              <input
                type="text"
                placeholder="Tìm kiếm theo tên..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{
                  width: '100%',
                  padding: '9px 14px 9px 36px',
                  border: '1px solid #e2e8f0',
                  borderRadius: '8px',
                  fontSize: '13px',
                  outline: 'none',
                  backgroundColor: '#ffffff',
                }}
              />
            </div>

            <select
              value={expertiseFilter}
              onChange={(e) => setExpertiseFilter(e.target.value)}
              style={{
                padding: '9px 14px',
                border: '1px solid #e2e8f0',
                borderRadius: '8px',
                fontSize: '13px',
                color: '#334155',
                backgroundColor: '#ffffff',
              }}
            >
              <option value="Tất cả">Chuyên môn: Tất cả</option>
              <option value="Deep Learning">Deep Learning</option>
              <option value="NLP">NLP</option>
              <option value="Computer Vision">Computer Vision</option>
              <option value="Generative AI">Generative AI</option>
              <option value="Reinforcement Learning">Reinforcement Learning</option>
            </select>

            <select
              value={loadFilter}
              onChange={(e) => setLoadFilter(e.target.value)}
              style={{
                padding: '9px 14px',
                border: '1px solid #e2e8f0',
                borderRadius: '8px',
                fontSize: '13px',
                color: '#334155',
                backgroundColor: '#ffffff',
              }}
            >
              <option value="Tất cả">Mức độ tải: Tất cả</option>
              <option value="Còn chỗ">Mức độ tải: Còn chỗ</option>
              <option value="Đã đầy">Mức độ tải: Đã đầy</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              style={{
                padding: '9px 14px',
                border: '1px solid #e2e8f0',
                borderRadius: '8px',
                fontSize: '13px',
                color: '#334155',
                backgroundColor: '#ffffff',
              }}
            >
              <option value="Tất cả">Trạng thái: Tất cả</option>
              <option value="Đã nhận lời">Đã nhận lời</option>
              <option value="Chờ phản hồi">Chờ phản hồi</option>
              <option value="Từ chối">Từ chối</option>
            </select>
          </div>

          {/* Grid vs Table View Mode */}
          <div style={{ display: 'flex', gap: '4px', backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '3px' }}>
            <button
              onClick={() => setViewMode('grid')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 12px',
                borderRadius: '6px',
                border: 'none',
                background: viewMode === 'grid' ? '#eff6ff' : 'transparent',
                color: viewMode === 'grid' ? '#2563eb' : '#64748b',
                fontWeight: viewMode === 'grid' ? 600 : 400,
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              <LayoutGrid size={15} />
              <span>Dạng lưới</span>
            </button>
            <button
              onClick={() => setViewMode('table')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 12px',
                borderRadius: '6px',
                border: 'none',
                background: viewMode === 'table' ? '#eff6ff' : 'transparent',
                color: viewMode === 'table' ? '#2563eb' : '#64748b',
                fontWeight: viewMode === 'table' ? 600 : 400,
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              <List size={15} />
              <span>Dạng bảng</span>
            </button>
          </div>
        </div>

        {/* View Mode: Grid (Cards as in Screenshot 4) */}
        {viewMode === 'grid' ? (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
              gap: '20px',
            }}
          >
            {reviewers.map((rev) => (
              <div
                key={rev.id}
                className="card"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '14px',
                  padding: '20px',
                }}
              >
                {/* Header: Avatar, Name, Affiliation */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <img
                    src={rev.avatar}
                    alt={rev.name}
                    style={{ width: '48px', height: '48px', borderRadius: '50%', objectFit: 'cover' }}
                  />
                  <div>
                    <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>
                      {rev.name}
                    </h3>
                    <p style={{ fontSize: '12px', color: '#64748b' }}>
                      {rev.academicTitle} - {rev.institution}
                    </p>
                  </div>
                </div>

                {/* Expertise Badges */}
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  {rev.expertise.map((exp, idx) => {
                    const colors = [
                      { bg: '#eff6ff', text: '#2563eb', border: '#bfdbfe' },
                      { bg: '#f5f3ff', text: '#7c3aed', border: '#ddd6fe' },
                      { bg: '#ecfdf5', text: '#059669', border: '#a7f3d0' },
                    ]
                    const c = colors[idx % colors.length]
                    return (
                      <span
                        key={idx}
                        style={{
                          backgroundColor: c.bg,
                          color: c.text,
                          border: `1px solid ${c.border}`,
                          fontSize: '11px',
                          padding: '2px 8px',
                          borderRadius: '6px',
                          fontWeight: 500,
                        }}
                      >
                        {exp}
                      </span>
                    )
                  })}
                </div>

                {/* Progress Assigned Papers */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#64748b', marginBottom: '6px' }}>
                    <span>Bài phụ trách</span>
                    <span style={{ fontWeight: 600, color: '#0f172a' }}>
                      {rev.assignedPapersCount}/{rev.maxPapersCount}
                    </span>
                  </div>
                  <div className="progress-track" style={{ height: '6px' }}>
                    <div
                      className="progress-fill"
                      style={{
                        width: `${(rev.assignedPapersCount / rev.maxPapersCount) * 100}%`,
                        backgroundColor: rev.assignedPapersCount >= rev.maxPapersCount ? '#2563eb' : '#3b82f6',
                      }}
                    />
                  </div>
                </div>

                {/* Status and Match Score */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '6px' }}>
                  {getStatusBadge(rev.status)}

                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '13px', fontWeight: 600, color: '#f59e0b' }}>
                    <Star size={14} fill="#f59e0b" color="#f59e0b" />
                    <span>Phù hợp: {rev.matchScore}%</span>
                  </div>
                </div>

                {/* Card Footer */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    borderTop: '1px solid #f1f5f9',
                    paddingTop: '12px',
                    marginTop: '4px',
                  }}
                >
                  <button
                    onClick={() => showToast(`Xem hồ sơ chi tiết của ${rev.academicTitle} ${rev.name}`)}
                    style={{ background: 'none', border: 'none', color: '#2563eb', fontWeight: 600, fontSize: '13px', cursor: 'pointer' }}
                  >
                    Xem hồ sơ
                  </button>
                  <button
                    onClick={() => showToast(`Tùy chọn cho phản biện ${rev.name}`)}
                    style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '4px' }}
                  >
                    <MoreHorizontal size={18} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          /* Table View */
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <table className="custom-table">
              <thead>
                <tr>
                  <th>TÊN PHẢN BIỆN</th>
                  <th>HỌC HÀM / ĐƠN VỊ</th>
                  <th>CHUYÊN MÔN</th>
                  <th>BÀI PHỤ TRÁCH</th>
                  <th>TRẠNG THÁI</th>
                  <th>ĐỘ PHÙ HỢP</th>
                  <th>HÀNH ĐỘNG</th>
                </tr>
              </thead>
              <tbody>
                {reviewers.map((rev) => (
                  <tr key={rev.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <img
                          src={rev.avatar}
                          alt={rev.name}
                          style={{ width: '32px', height: '32px', borderRadius: '50%', objectFit: 'cover' }}
                        />
                        <span style={{ fontWeight: 600 }}>{rev.name}</span>
                      </div>
                    </td>
                    <td style={{ color: '#64748b' }}>
                      {rev.academicTitle} - {rev.institution}
                    </td>
                    <td>{rev.expertise.join(', ')}</td>
                    <td>
                      <strong>{rev.assignedPapersCount}</strong> / {rev.maxPapersCount} bài
                    </td>
                    <td>{getStatusBadge(rev.status)}</td>
                    <td style={{ fontWeight: 600, color: '#f59e0b' }}>⭐ {rev.matchScore}%</td>
                    <td>
                      <button
                        onClick={() => showToast(`Xem hồ sơ ${rev.name}`)}
                        className="link-btn"
                        style={{ border: 'none', background: 'none' }}
                      >
                        Xem hồ sơ
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Modal: Mời phản biện mới */}
        {showInviteModal && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(15, 23, 42, 0.5)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 100,
              padding: '20px',
            }}
          >
            <div
              style={{
                backgroundColor: '#ffffff',
                borderRadius: '14px',
                width: '100%',
                maxWidth: '480px',
                padding: '24px',
                boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h3 style={{ fontSize: '18px', fontWeight: 600, color: '#0f172a' }}>Mời phản biện mới</h3>
                <button
                  onClick={() => setShowInviteModal(false)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleSendInvite} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 500, color: '#334155', marginBottom: '6px' }}>
                    Họ và tên nhà khoa học *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ví dụ: GS.TS. Hoàng Văn T"
                    value={inviteName}
                    onChange={(e) => setInviteName(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '9px 12px',
                      border: '1px solid #cbd5e1',
                      borderRadius: '8px',
                      fontSize: '13px',
                      outline: 'none',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 500, color: '#334155', marginBottom: '6px' }}>
                    Email học thuật *
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="name@university.edu.vn"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '9px 12px',
                      border: '1px solid #cbd5e1',
                      borderRadius: '8px',
                      fontSize: '13px',
                      outline: 'none',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 500, color: '#334155', marginBottom: '6px' }}>
                    Lĩnh vực chuyên môn
                  </label>
                  <select
                    value={inviteExpertise}
                    onChange={(e) => setInviteExpertise(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '9px 12px',
                      border: '1px solid #cbd5e1',
                      borderRadius: '8px',
                      fontSize: '13px',
                      outline: 'none',
                      backgroundColor: '#ffffff',
                    }}
                  >
                    <option value="Deep Learning">Deep Learning / Machine Learning</option>
                    <option value="NLP">Xử lý ngôn ngữ tự nhiên (NLP)</option>
                    <option value="Computer Vision">Thị giác máy tính (Computer Vision)</option>
                    <option value="Cybersecurity">An toàn thông tin & Bảo mật</option>
                  </select>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '12px' }}>
                  <button
                    type="button"
                    onClick={() => setShowInviteModal(false)}
                    className="btn btn-secondary"
                  >
                    Hủy
                  </button>
                  <button type="submit" className="btn btn-primary">
                    Gửi thư mời
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
