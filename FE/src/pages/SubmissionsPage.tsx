import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Plus,
  Search,
  Sparkles,
  UserCheck,
  FileSpreadsheet,
  X,
  ChevronLeft,
  ChevronRight,
  Check,
} from 'lucide-react'
import { TopHeader } from '../layouts/TopHeader'
import { papersApi } from '../api/papersApi'
import type { PaperItem } from '../types/paper'

export const SubmissionsPage: React.FC = () => {
  const [papers, setPapers] = useState<PaperItem[]>([])
  const [selectedIds, setSelectedIds] = useState<string[]>(['SUB-0128', 'SUB-0130', 'SUB-0131'])
  const [search, setSearch] = useState('')
  const [topicFilter, setTopicFilter] = useState('Tất cả')
  const [statusFilter, setStatusFilter] = useState('Tất cả')
  const [reviewerFilter, setReviewerFilter] = useState('Tất cả')
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(8)
  const [loading, setLoading] = useState(true)
  const [showAddModal, setShowAddModal] = useState(false)
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  // New paper form state
  const [newTitle, setNewTitle] = useState('')
  const [newAuthors, setNewAuthors] = useState('')
  const [newTopic, setNewTopic] = useState('AI/ML')

  const fetchPapers = React.useCallback(async () => {
    try {
      setLoading(true)
      const data = await papersApi.getAll({
        search,
        topic: topicFilter,
        status: statusFilter,
        reviewer: reviewerFilter,
      })
      setPapers(data)
    } finally {
      setLoading(false)
    }
  }, [search, topicFilter, statusFilter, reviewerFilter])

  useEffect(() => {
    fetchPapers()
  }, [fetchPapers])

  const toggleSelect = (id: string) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter((item) => item !== id))
    } else {
      setSelectedIds([...selectedIds, id])
    }
  }

  const toggleSelectAll = () => {
    if (selectedIds.length === papers.length) {
      setSelectedIds([])
    } else {
      setSelectedIds(papers.map((p) => p.id))
    }
  }

  const handleAddPaper = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTitle.trim()) return

    const created = await papersApi.create({
      title: newTitle,
      authors: newAuthors || 'GS. Nguyễn Văn B',
      topics: [newTopic],
      aiConfidence: 88,
    })

    setPapers([created, ...papers])
    setShowAddModal(false)
    setNewTitle('')
    setNewAuthors('')
    showToast(`Đã thêm bài báo "${created.title}" thành công!`)
  }

  const showToast = (msg: string) => {
    setToastMessage(msg)
    setTimeout(() => setToastMessage(null), 3500)
  }

  const handleBatchSummarize = () => {
    showToast(`Đang chạy tóm tắt AI hàng loạt cho ${selectedIds.length} bài báo đã chọn...`)
  }

  const handleBatchAssign = () => {
    showToast(`Hệ thống đang chạy phân bổ tự động cho ${selectedIds.length} bài báo!`)
  }

  const handleExportExcel = () => {
    showToast('Đang xuất danh sách ra file Excel (submission-icse2026.xlsx)...')
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Đã gán phản biện':
        return <span className="badge badge-green">Đã gán phản biện</span>
      case 'Chờ gợi ý phản biện':
        return <span className="badge badge-amber">Chờ gợi ý phản biện</span>
      case 'Hoàn tất':
        return <span className="badge badge-green">Hoàn tất</span>
      case 'Đang tóm tắt AI':
        return <span className="badge badge-purple">Đang tóm tắt AI</span>
      case 'Mới nộp':
      case 'Mới':
        return <span className="badge badge-blue">Mới nộp</span>
      default:
        return <span className="badge badge-gray">{status}</span>
    }
  }

  const getTopicBadge = (topic: string) => {
    if (topic === 'AI/ML') return <span key={topic} className="badge badge-blue">AI/ML</span>
    if (topic === 'Bảo mật') return <span key={topic} className="badge badge-red">Bảo mật</span>
    if (topic === 'NLP') return <span key={topic} className="badge badge-purple">NLP</span>
    if (topic === 'Hệ thống') return <span key={topic} className="badge badge-green">Hệ thống</span>
    return <span key={topic} className="badge badge-gray">{topic}</span>
  }

  // Pagination slice
  const safePapers = Array.isArray(papers) ? papers : []
  const startIndex = (currentPage - 1) * pageSize
  const paginatedPapers = safePapers.slice(startIndex, startIndex + pageSize)
  const totalItems = 128 // Display 128 as in screenshot

  return (
    <>
      <TopHeader showSearch={false} />

      <div className="page-container">
        {/* Toast alert */}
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

        {/* Title & Action */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
          <div>
            <h1 style={{ fontSize: '24px', fontWeight: 700, color: '#0f172a' }}>Danh sách bài nộp</h1>
            <p style={{ fontSize: '13px', color: '#64748b', marginTop: '2px' }}>
              Quản lý và gán phản biện các bài báo nộp cho hội thảo khoa học ICSE 2026
            </p>
          </div>
          <button
            onClick={() => setShowAddModal(true)}
            className="btn btn-primary"
            style={{ padding: '9px 18px' }}
          >
            <Plus size={16} />
            <span>Thêm bài báo</span>
          </button>
        </div>

        {/* Filters bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ position: 'relative', flex: 1, minWidth: '280px' }}>
            <Search
              size={16}
              style={{
                position: 'absolute',
                left: '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#94a3b8',
              }}
            />
            <input
              type="text"
              placeholder="Tìm theo tên bài báo, tác giả..."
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

          <div style={{ display: 'flex', gap: '10px' }}>
            <select
              value={topicFilter}
              onChange={(e) => setTopicFilter(e.target.value)}
              style={{
                padding: '9px 14px',
                border: '1px solid #e2e8f0',
                borderRadius: '8px',
                fontSize: '13px',
                color: '#334155',
                backgroundColor: '#ffffff',
                cursor: 'pointer',
              }}
            >
              <option value="Tất cả">Chủ đề: Tất cả</option>
              <option value="AI/ML">AI/ML</option>
              <option value="Bảo mật">Bảo mật</option>
              <option value="NLP">NLP</option>
              <option value="Hệ thống">Hệ thống</option>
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
                cursor: 'pointer',
              }}
            >
              <option value="Tất cả">Trạng thái: Tất cả</option>
              <option value="Đã gán phản biện">Đã gán phản biện</option>
              <option value="Chờ gợi ý phản biện">Chờ gợi ý phản biện</option>
              <option value="Hoàn tất">Hoàn tất</option>
              <option value="Đang tóm tắt AI">Đang tóm tắt AI</option>
              <option value="Mới nộp">Mới nộp</option>
            </select>

            <select
              value={reviewerFilter}
              onChange={(e) => setReviewerFilter(e.target.value)}
              style={{
                padding: '9px 14px',
                border: '1px solid #e2e8f0',
                borderRadius: '8px',
                fontSize: '13px',
                color: '#334155',
                backgroundColor: '#ffffff',
                cursor: 'pointer',
              }}
            >
              <option value="Tất cả">Phản biện: Tất cả</option>
              <option value="assigned">Đã gán</option>
              <option value="unassigned">Chưa gán</option>
            </select>
          </div>
        </div>

        {/* Bulk Action Bar (when rows selected) */}
        {selectedIds.length > 0 && (
          <div className="bulk-bar">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#1e40af', fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={selectedIds.length > 0}
                onChange={toggleSelectAll}
                style={{ width: '16px', height: '16px', accentColor: '#2563eb', cursor: 'pointer' }}
              />
              <span>Đang chọn {selectedIds.length} bài báo</span>
            </div>

            <div className="bulk-bar-actions">
              <button onClick={handleBatchSummarize} className="btn btn-primary btn-sm">
                <Sparkles size={14} />
                <span>Tóm tắt AI hàng loạt</span>
              </button>
              <button onClick={handleBatchAssign} className="btn btn-secondary btn-sm">
                <UserCheck size={14} />
                <span>Gán phản biện hàng loạt</span>
              </button>
              <button onClick={handleExportExcel} className="btn btn-secondary btn-sm">
                <FileSpreadsheet size={14} />
                <span>Xuất Excel</span>
              </button>
              <button
                onClick={() => setSelectedIds([])}
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: '#64748b',
                  padding: '4px',
                }}
                title="Hủy chọn"
              >
                <X size={16} />
              </button>
            </div>
          </div>
        )}

        {/* Papers Table */}
        <div className="card" style={{ padding: '0', overflow: 'hidden' }}>
          <div className="table-container" style={{ margin: 0 }}>
            <table className="custom-table">
              <thead>
                <tr>
                  <th style={{ width: '40px', textAlign: 'center' }}>
                    <input
                      type="checkbox"
                      checked={selectedIds.length === papers.length && papers.length > 0}
                      onChange={toggleSelectAll}
                      style={{ width: '16px', height: '16px', accentColor: '#2563eb', cursor: 'pointer' }}
                    />
                  </th>
                  <th style={{ width: '100px' }}>Mã</th>
                  <th>Tiêu đề bài báo</th>
                  <th>Tác giả</th>
                  <th>Chủ đề AI</th>
                  <th style={{ width: '130px' }}>Độ tin cậy</th>
                  <th>Trạng thái</th>
                  <th>Phản biện</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                      Đang tải danh sách bài báo...
                    </td>
                  </tr>
                ) : paginatedPapers.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                      Không tìm thấy bài nộp nào phù hợp với bộ lọc.
                    </td>
                  </tr>
                ) : (
                  paginatedPapers.map((paper) => {
                    const isChecked = selectedIds.includes(paper.id)
                    return (
                      <tr
                        key={paper.id}
                        style={{
                          backgroundColor: isChecked ? '#f8fafc' : undefined,
                        }}
                      >
                        <td style={{ textAlign: 'center' }}>
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleSelect(paper.id)}
                            style={{ width: '16px', height: '16px', accentColor: '#2563eb', cursor: 'pointer' }}
                          />
                        </td>
                        <td style={{ fontWeight: 600, color: '#334155' }}>
                          <Link
                            to={`/submissions/${paper.id}`}
                            style={{ color: '#2563eb', textDecoration: 'none' }}
                          >
                            {paper.code}
                          </Link>
                        </td>
                        <td style={{ maxWidth: '320px', fontWeight: 500 }}>
                          <Link
                            to={`/submissions/${paper.id}`}
                            style={{ color: '#0f172a', textDecoration: 'none' }}
                            className="hover-underline"
                          >
                            {paper.title.length > 50 ? `${paper.title.slice(0, 50)}...` : paper.title}
                          </Link>
                        </td>
                        <td style={{ color: '#64748b', fontSize: '13px' }}>
                          {typeof paper.authors === 'string' ? paper.authors : paper.authors.join(', ')}
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                            {paper.topics.map((t) => getTopicBadge(t))}
                          </div>
                        </td>
                        <td>
                          <div className="progress-bar-container">
                            <div className="progress-track">
                              <div
                                className="progress-fill"
                                style={{ width: `${paper.aiConfidence || 80}%` }}
                              />
                            </div>
                            <span className="progress-text">{paper.aiConfidence || 80}%</span>
                          </div>
                        </td>
                        <td>{getStatusBadge(paper.status)}</td>
                        <td>
                          {paper.assignedReviewers && paper.assignedReviewers.length > 0 ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <img
                                src={
                                  paper.assignedReviewers[0].avatar ||
                                  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80'
                                }
                                alt="Reviewer"
                                style={{ width: '26px', height: '26px', borderRadius: '50%', objectFit: 'cover' }}
                              />
                              <span style={{ fontSize: '12px', fontWeight: 500, color: '#334155' }}>
                                {paper.assignedReviewers[0].name.length > 15
                                  ? `${paper.assignedReviewers[0].name.slice(0, 15)}...`
                                  : paper.assignedReviewers[0].name}
                              </span>
                            </div>
                          ) : (
                            <button
                              onClick={() => showToast(`Gợi ý AI phân bổ phản biện cho bài ${paper.code}`)}
                              className="btn btn-secondary btn-sm"
                              style={{ color: '#64748b', fontSize: '12px', padding: '3px 8px' }}
                            >
                              + Gán phản biện
                            </button>
                          )}
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Table Footer & Pagination */}
          <div
            style={{
              padding: '14px 20px',
              borderTop: '1px solid #f1f5f9',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: '13px',
              color: '#64748b',
              flexWrap: 'wrap',
              gap: '12px',
            }}
          >
            <span>Hiển thị 1-{Math.min(pageSize, papers.length)} trên {totalItems} bài báo</span>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <button
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                style={{
                  border: '1px solid #e2e8f0',
                  borderRadius: '6px',
                  background: '#ffffff',
                  padding: '4px 8px',
                  cursor: currentPage === 1 ? 'not-allowed' : 'pointer',
                  color: '#64748b',
                }}
              >
                <ChevronLeft size={16} />
              </button>

              <button
                style={{
                  border: 'none',
                  borderRadius: '6px',
                  backgroundColor: '#2563eb',
                  color: '#ffffff',
                  padding: '4px 10px',
                  fontWeight: 600,
                  fontSize: '13px',
                }}
              >
                1
              </button>
              <button
                onClick={() => setCurrentPage(2)}
                style={{
                  border: '1px solid #e2e8f0',
                  borderRadius: '6px',
                  background: '#ffffff',
                  padding: '4px 10px',
                  color: '#334155',
                  cursor: 'pointer',
                }}
              >
                2
              </button>
              <button
                onClick={() => setCurrentPage(3)}
                style={{
                  border: '1px solid #e2e8f0',
                  borderRadius: '6px',
                  background: '#ffffff',
                  padding: '4px 10px',
                  color: '#334155',
                  cursor: 'pointer',
                }}
              >
                3
              </button>
              <span style={{ padding: '0 4px' }}>...</span>
              <button
                style={{
                  border: '1px solid #e2e8f0',
                  borderRadius: '6px',
                  background: '#ffffff',
                  padding: '4px 10px',
                  color: '#334155',
                }}
              >
                16
              </button>

              <button
                onClick={() => setCurrentPage((p) => p + 1)}
                style={{
                  border: '1px solid #e2e8f0',
                  borderRadius: '6px',
                  background: '#ffffff',
                  padding: '4px 8px',
                  cursor: 'pointer',
                  color: '#64748b',
                }}
              >
                <ChevronRight size={16} />
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span>Số dòng/trang:</span>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                style={{
                  border: '1px solid #e2e8f0',
                  borderRadius: '6px',
                  padding: '4px 8px',
                  fontSize: '13px',
                  backgroundColor: '#ffffff',
                  color: '#334155',
                }}
              >
                <option value={8}>8</option>
                <option value={15}>15</option>
                <option value={30}>30</option>
              </select>
            </div>
          </div>
        </div>

        {/* Modal: Thêm bài báo */}
        {showAddModal && (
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
                maxWidth: '520px',
                padding: '24px',
                boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h3 style={{ fontSize: '18px', fontWeight: 600, color: '#0f172a' }}>Thêm bài báo mới</h3>
                <button
                  onClick={() => setShowAddModal(false)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleAddPaper} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 500, color: '#334155', marginBottom: '6px' }}>
                    Tiêu đề bài báo *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Nhập tên bài báo..."
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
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
                    Tác giả (phân tách bằng dấu phẩy)
                  </label>
                  <input
                    type="text"
                    placeholder="Ví dụ: GS. Nguyễn Văn B, TS. Trần C"
                    value={newAuthors}
                    onChange={(e) => setNewAuthors(e.target.value)}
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
                    Chủ đề chính
                  </label>
                  <select
                    value={newTopic}
                    onChange={(e) => setNewTopic(e.target.value)}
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
                    <option value="AI/ML">Trí tuệ nhân tạo (AI/ML)</option>
                    <option value="Bảo mật">An toàn thông tin / Bảo mật</option>
                    <option value="NLP">Xử lý ngôn ngữ tự nhiên (NLP)</option>
                    <option value="Hệ thống">Hệ thống phân tán</option>
                  </select>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '12px' }}>
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="btn btn-secondary"
                  >
                    Hủy
                  </button>
                  <button type="submit" className="btn btn-primary">
                    Xác nhận thêm
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </>
  )
}
