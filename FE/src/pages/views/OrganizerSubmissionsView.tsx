import React, { useState } from 'react'
import {
  Search,
  Filter,
  Download,
  CheckCircle2,
  Eye,
  UserCheck,
} from 'lucide-react'

interface OrganizerSubmissionsViewProps {
  onSelectPaper?: (paperId: string) => void
}

interface SubmissionItem {
  id: string
  paperCode: string
  title: string
  leadAuthor: string
  track: string
  statusKey: 'under_review' | 'revision' | 'accepted' | 'rejected' | 'screening'
  statusLabel: string
  reviewersRatio: string
  avgScore: string
}

const mockSubmissions: SubmissionItem[] = [
  {
    id: 'p-1',
    paperCode: 'VCAI-2026-0842',
    title:
      'Kiến trúc Zero-Trust và Watermark Động bảo vệ Bản thảo Khoa học trong Môi trường Quản lý Đa Hội thảo',
    leadAuthor: 'TS. Trần Minh Tuấn (HUCE)',
    track: 'AI & Security',
    statusKey: 'under_review',
    statusLabel: 'Đang phản biện kín',
    reviewersRatio: '2/2',
    avgScore: '8.5',
  },
  {
    id: 'p-2',
    paperCode: 'VCAI-2026-0711',
    title:
      'Tối ưu hóa Thuật toán Phân cụm Không gian trong Dự báo Mật độ Giao thông Đô thị Thông minh',
    leadAuthor: 'TS. Hoàng Văn Đạt (ĐHBK)',
    track: 'Smart Mobility',
    statusKey: 'revision',
    statusLabel: 'Yêu cầu sửa đổi (Revision)',
    reviewersRatio: '2/2',
    avgScore: '7.0',
  },
  {
    id: 'p-3',
    paperCode: 'VCAI-2026-0655',
    title:
      'Ứng dụng Mô hình Ngôn ngữ Lớn trong Trích xuất Tri thức Văn bản Y tế Tiếng Việt',
    leadAuthor: 'PGS. Vũ Thị Thảo (ĐHQG)',
    track: 'NLP & Health',
    statusKey: 'accepted',
    statusLabel: 'Đã chấp nhận (Accept)',
    reviewersRatio: '3/3',
    avgScore: '9.2',
  },
  {
    id: 'p-4',
    paperCode: 'VCAI-2026-0520',
    title:
      'Khảo sát Đánh giá Rủi ro Bảo mật trong Hợp đồng Thông minh Blockchain',
    leadAuthor: 'ThS. Lê Quang Huy (PTIT)',
    track: 'Blockchain',
    statusKey: 'rejected',
    statusLabel: 'Từ chối (Reject)',
    reviewersRatio: '2/2',
    avgScore: '4.2',
  },
  {
    id: 'p-5',
    paperCode: 'VCAI-2026-0419',
    title:
      'Dự báo Nhu cầu Năng lượng Tái tạo bằng Mạng Nơ-ron Tích chập Không-Thời gian',
    leadAuthor: 'ThS. Nguyễn Mai Anh (ĐHBK)',
    track: 'Green Computing',
    statusKey: 'screening',
    statusLabel: 'Chờ sơ duyệt (Screening)',
    reviewersRatio: '0/2',
    avgScore: '--',
  },
]

export const OrganizerSubmissionsView: React.FC<
  OrganizerSubmissionsViewProps
> = ({ onSelectPaper }) => {
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedTrack, setSelectedTrack] = useState('all')
  const [selectedStatus, setSelectedStatus] = useState('all')
  const [selectedIds, setSelectedIds] = useState<string[]>([])

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedIds(mockSubmissions.map((s) => s.id))
    } else {
      setSelectedIds([])
    }
  }

  const handleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  const filtered = mockSubmissions.filter((sub) => {
    const matchSearch =
      sub.paperCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
      sub.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      sub.leadAuthor.toLowerCase().includes(searchTerm.toLowerCase())
    const matchTrack =
      selectedTrack === 'all' || sub.track.toLowerCase().includes(selectedTrack)
    const matchStatus =
      selectedStatus === 'all' || sub.statusKey === selectedStatus
    return matchSearch && matchTrack && matchStatus
  })

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="view-header-bar">
        <div>
          <h1 className="view-title-main">Quản lý Bài gửi & Tiến độ Phản biện</h1>
          <p className="view-sub-text">
            Theo dõi bản thảo qua 11 trạng thái chuẩn quốc tế, gán reviewer và phê duyệt chấp thuận.
          </p>
        </div>
        <div className="view-header-actions">
          <button
            type="button"
            className="btn-secondary-craft"
            onClick={() => alert('Xuất danh sách bài nộp ra Excel (CSV)...')}
          >
            <Download size={14} />
            <span>Xuất dữ liệu Excel</span>
          </button>
          <button
            type="button"
            className="btn-primary-craft"
            onClick={() =>
              alert(`Thực hiện tác vụ hàng loạt trên ${selectedIds.length} bài nộp đã chọn.`)
            }
          >
            <CheckCircle2 size={14} />
            <span>Tác vụ hàng loạt ({selectedIds.length})</span>
          </button>
        </div>
      </div>

      {/* Table Container */}
      <div className="craft-surface overflow-hidden">
        {/* Single-row Compact Filter Bar */}
        <div className="filter-bar-single-row">
          <div className="filter-inputs-group">
            <div className="filter-search-box">
              <Search size={14} className="filter-search-icon" />
              <input
                type="text"
                placeholder="Tìm mã bài (VCAI-2026-...), tiêu đề..."
                className="filter-search-input"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <select
              className="filter-select-craft"
              value={selectedTrack}
              onChange={(e) => setSelectedTrack(e.target.value)}
            >
              <option value="all">Tất cả chuyên đề</option>
              <option value="ai">AI & Machine Learning</option>
              <option value="security">Security & Privacy</option>
              <option value="mobility">Smart Mobility</option>
              <option value="blockchain">Blockchain</option>
            </select>

            <select
              className="filter-select-craft"
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="under_review">Đang phản biện kín</option>
              <option value="revision">Yêu cầu sửa đổi</option>
              <option value="accepted">Đã chấp nhận</option>
              <option value="rejected">Từ chối</option>
              <option value="screening">Chờ sơ duyệt</option>
            </select>

            <button type="button" className="btn-secondary-craft">
              <Filter size={13} />
              <span>Lọc</span>
            </button>
          </div>

          <div className="filter-results-count tabular-nums">
            Hiển thị{' '}
            <strong className="text-slate-800 tabular-nums">
              {filtered.length}
            </strong>{' '}
            trên <strong className="text-slate-800 tabular-nums">142</strong> bài
            nộp
          </div>
        </div>

        {/* Airy Table with 52px Row Height & 6px Status Dots */}
        <div className="craft-table-container">
          <table className="craft-table">
            <thead className="craft-table-head">
              <tr>
                <th className="pl-5 w-10">
                  <input
                    type="checkbox"
                    className="rounded border-slate-300"
                    onChange={handleSelectAll}
                    checked={
                      selectedIds.length === mockSubmissions.length &&
                      mockSubmissions.length > 0
                    }
                  />
                </th>
                <th>Mã bài</th>
                <th>Tiêu đề bài báo khoa học</th>
                <th>Tác giả chính</th>
                <th>Chuyên đề</th>
                <th>Trạng thái (Pill + Dot 6px)</th>
                <th className="tabular-nums">Reviewer</th>
                <th className="tabular-nums">Điểm TB</th>
                <th className="pr-5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((sub) => {
                const isSelected = selectedIds.includes(sub.id)
                return (
                  <tr
                    key={sub.id}
                    className={`craft-table-row ${
                      isSelected ? 'bg-blue-50/40' : ''
                    }`}
                  >
                    <td className="craft-table-cell pl-5">
                      <input
                        type="checkbox"
                        className="rounded border-slate-300"
                        checked={isSelected}
                        onChange={() => handleSelectOne(sub.id)}
                      />
                    </td>
                    <td className="craft-table-cell font-mono-code font-bold text-[#1E40AF]">
                      {sub.paperCode}
                    </td>
                    <td className="craft-table-cell max-w-xs font-medium text-slate-900 truncate">
                      {sub.title}
                    </td>
                    <td className="craft-table-cell text-slate-700">
                      {sub.leadAuthor}
                    </td>
                    <td className="craft-table-cell text-slate-600">
                      {sub.track}
                    </td>
                    <td className="craft-table-cell">
                      {sub.statusKey === 'accepted' && (
                        <span className="craft-status-pill pill-emerald">
                          <span className="status-dot-6px" />
                          <span>{sub.statusLabel}</span>
                        </span>
                      )}
                      {(sub.statusKey === 'under_review' ||
                        sub.statusKey === 'revision') && (
                        <span className="craft-status-pill pill-amber">
                          <span className="status-dot-6px" />
                          <span>{sub.statusLabel}</span>
                        </span>
                      )}
                      {sub.statusKey === 'rejected' && (
                        <span className="craft-status-pill pill-rose">
                          <span className="status-dot-6px" />
                          <span>{sub.statusLabel}</span>
                        </span>
                      )}
                      {sub.statusKey === 'screening' && (
                        <span className="craft-status-pill pill-blue">
                          <span className="status-dot-6px" />
                          <span>{sub.statusLabel}</span>
                        </span>
                      )}
                    </td>
                    <td className="craft-table-cell tabular-nums font-semibold text-slate-700">
                      {sub.reviewersRatio}
                    </td>
                    <td className="craft-table-cell tabular-nums font-bold text-slate-900">
                      {sub.avgScore}
                    </td>
                    <td className="craft-table-cell pr-5 text-right">
                      <div className="inline-flex items-center gap-1.5 justify-end">
                        <button
                          type="button"
                          className="btn-secondary-craft py-1 px-2.5 text-[11px]"
                          onClick={() => {
                            if (onSelectPaper) {
                              onSelectPaper(sub.paperCode)
                            } else {
                              alert(`Xem chi tiết bài báo ${sub.paperCode}`)
                            }
                          }}
                        >
                          <Eye size={12} />
                          <span>Xem chi tiết</span>
                        </button>
                        {sub.statusKey === 'screening' ? (
                          <button
                            type="button"
                            className="py-1 px-2.5 rounded-lg text-[11px] font-semibold bg-blue-50 text-[#1E40AF] border border-blue-200 hover:bg-blue-100 transition-colors inline-flex items-center gap-1"
                            onClick={() =>
                              alert(`Gán reviewer cho bài nộp ${sub.paperCode}`)
                            }
                          >
                            <UserCheck size={12} />
                            <span>Gán Reviewer</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="py-1 px-2.5 rounded-lg text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 transition-colors inline-flex items-center gap-1"
                            onClick={() =>
                              alert(`Phê duyệt quyết định học thuật cho bài ${sub.paperCode}`)
                            }
                          >
                            <CheckCircle2 size={12} />
                            <span>Phê duyệt</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="p-3.5 border-t border-slate-100 bg-[#f8fafc] flex items-center justify-between text-xs text-slate-500">
          <span className="tabular-nums">Trang 1 / 15</span>
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              disabled
              className="px-2.5 py-1 rounded border border-slate-200 bg-white text-slate-300 text-[11px] font-semibold cursor-not-allowed"
            >
              ← Trước
            </button>
            <button
              type="button"
              className="px-2.5 py-1 rounded bg-[#1e40af] text-white text-[11px] font-semibold"
            >
              1
            </button>
            <button
              type="button"
              className="px-2.5 py-1 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[11px] font-semibold"
            >
              2
            </button>
            <button
              type="button"
              className="px-2.5 py-1 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-[11px] font-semibold"
            >
              Sau →
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

