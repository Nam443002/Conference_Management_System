import React, { useState } from 'react'
import {
  Search,
  Sparkles,
  Calendar,
  MapPin,
  ArrowRight,
  BookOpen,
  FileCheck,
  Building,
} from 'lucide-react'
import { useToast } from '../../components/ui/ToastProvider'

interface AuthorPortalViewProps {
  onSelectConference?: (confId: string) => void
  onNavigateToNewSubmission?: () => void
}

export const AuthorPortalView: React.FC<AuthorPortalViewProps> = ({
  onSelectConference,
  onNavigateToNewSubmission,
}) => {
  const toast = useToast()
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedField, setSelectedField] = useState('all')

  return (
    <div className="space-y-8">
      {/* Hero Section with Radial Mesh Pattern */}
      <div className="craft-surface hero-mesh-pattern author-hero-wrap">
        <div className="space-y-4 max-w-3xl">
          <div className="author-hero-badge">
            <span className="w-1.5 h-1.5 rounded-full bg-[#1E40AF]" />
            <span>Nền tảng Học thuật Số hóa Toàn trình</span>
          </div>

          <h1 className="author-hero-title">
            Tìm hội thảo phù hợp.
            <br />
            Đưa nghiên cứu tiến xa hơn.
          </h1>

          <p className="author-hero-desc">
            Khám phá các hội thảo khoa học uy tín, nộp bài báo theo chuẩn quốc tế, bảo vệ bản thảo với Dynamic Forensic Watermark và khai thác trợ lý AI hỗ trợ tóm tắt, phản biện.
          </p>
        </div>

        {/* Central Prominent Search Bar */}
        <div className="author-search-bar">
          <div className="flex-1 flex items-center gap-2 px-3">
            <Search size={16} className="text-slate-400 shrink-0" />
            <input
              type="text"
              placeholder="Tìm tên hội thảo, chủ đề AI, đơn vị tổ chức (HUCE, VAST, ĐHQG)..."
              className="w-full text-xs text-slate-800 placeholder-slate-400 outline-none py-1.5 bg-transparent"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="h-6 w-px bg-slate-200 hidden sm:block" />
          <select
            className="text-xs text-slate-700 bg-transparent px-3 py-1.5 outline-none font-medium cursor-pointer"
            value={selectedField}
            onChange={(e) => setSelectedField(e.target.value)}
          >
            <option value="all">Lĩnh vực: Tất cả chuyên ngành</option>
            <option value="ai">Khoa học Máy tính & AI</option>
            <option value="engineering">Kỹ thuật & Xây dựng</option>
            <option value="environment">Môi trường & Năng lượng</option>
          </select>
          <button
            type="button"
            className="btn-primary-craft py-2 px-5 text-xs whitespace-nowrap"
            onClick={() => toast.info('Chức năng hiện chưa khả dụng.')}
          >
            <Search size={13} />
            <span>Tìm kiếm</span>
          </button>
        </div>

        {/* Stats Cluster */}
        <div className="flex flex-wrap items-center gap-6 text-xs text-slate-500 pt-1">
          <div className="flex items-center gap-1.5">
            <FileCheck size={14} className="text-emerald-600" />
            <span>
              <strong className="text-slate-800 tabular-nums">1,420+</strong> Bài báo đã công bố
            </span>
          </div>
          <span>•</span>
          <div className="flex items-center gap-1.5">
            <Calendar size={14} className="text-[#1E40AF]" />
            <span>
              <strong className="text-slate-800 tabular-nums">32</strong> Hội thảo chuyên ngành
            </span>
          </div>
          <span>•</span>
          <div className="flex items-center gap-1.5">
            <Building size={14} className="text-purple-600" />
            <span>
              <strong className="text-slate-800 tabular-nums">48</strong> Viện nghiên cứu & Đơn vị đào tạo
            </span>
          </div>
        </div>
      </div>

      {/* Featured Conferences Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 tracking-tight">
              Hội thảo Khoa học Nổi bật (Featured Conferences)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Các hội thảo quốc tế và quốc gia đang tiếp nhận bản thảo toàn văn
            </p>
          </div>
          {onNavigateToNewSubmission && (
            <button
              type="button"
              className="text-xs font-semibold text-[#1E40AF] hover:underline flex items-center gap-1"
              onClick={onNavigateToNewSubmission}
            >
              <span>Nộp bài bản thảo mới</span>
              <ArrowRight size={13} />
            </button>
          )}
        </div>

        <div className="author-conferences-grid">
          {/* Card 1: VCAI 2026 */}
          <div
            className="craft-surface conference-card"
            onClick={() => {
              if (onSelectConference) onSelectConference('VCAI-2026')
            }}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="craft-status-pill pill-emerald">
                  <span className="status-dot-6px" />
                  <span>Đang mở nộp bài</span>
                </span>
                <span className="font-mono-code text-[11px] font-bold text-slate-400">
                  VCAI-2026
                </span>
              </div>

              <div>
                <h3 className="text-sm font-bold text-slate-900 leading-snug">
                  Hội thảo Trí tuệ Nhân tạo Việt Nam 2026 (VCAI 2026)
                </h3>
                <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-1.5">
                  <Building size={12} />
                  <span>Đại học Quốc gia & Viện Hàn lâm KH&CN</span>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 text-xs text-slate-600 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1 text-[11px] text-slate-500">
                    <Calendar size={12} />
                    <span>Hạn nộp bài:</span>
                  </span>
                  <strong className="text-rose-600 tabular-nums">
                    15/11/2026 (Còn 13 ngày)
                  </strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1 text-[11px] text-slate-500">
                    <MapPin size={12} />
                    <span>Địa điểm:</span>
                  </span>
                  <span className="font-medium text-slate-800">
                    Trung tâm Đổi mới Sáng tạo, Hà Nội
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-[11px] text-slate-500">
                Chuyên đề: AI, Computer Vision, NLP
              </span>
              <span className="font-semibold text-[#1E40AF] inline-flex items-center gap-1">
                <span>Xem chi tiết & Nộp bài</span>
                <ArrowRight size={12} />
              </span>
            </div>
          </div>

          {/* Card 2: ICAIDS 2026 */}
          <div
            className="craft-surface conference-card"
            onClick={() => {
              if (onSelectConference) onSelectConference('ICAIDS-2026')
            }}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="craft-status-pill pill-emerald">
                  <span className="status-dot-6px" />
                  <span>Đang mở nộp bài</span>
                </span>
                <span className="font-mono-code text-[11px] font-bold text-slate-400">
                  ICAIDS-2026
                </span>
              </div>

              <div>
                <h3 className="text-sm font-bold text-slate-900 leading-snug">
                  Hội thảo Quốc tế về Trí tuệ Nhân tạo & Chuyển đổi số
                </h3>
                <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-1.5">
                  <Building size={12} />
                  <span>Đại học Xây dựng Hà Nội (HUCE)</span>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 text-xs text-slate-600 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1 text-[11px] text-slate-500">
                    <Calendar size={12} />
                    <span>Hạn nộp bài:</span>
                  </span>
                  <strong className="text-slate-800 tabular-nums">
                    30/11/2026
                  </strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1 text-[11px] text-slate-500">
                    <MapPin size={12} />
                    <span>Địa điểm:</span>
                  </span>
                  <span className="font-medium text-slate-800">
                    TP. Đà Nẵng
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-[11px] text-slate-500">
                Chuyên đề: Smart City, Big Data
              </span>
              <span className="font-semibold text-[#1E40AF] inline-flex items-center gap-1">
                <span>Xem chi tiết & Nộp bài</span>
                <ArrowRight size={12} />
              </span>
            </div>
          </div>

          {/* Card 3: SET 2026 */}
          <div
            className="craft-surface conference-card"
            onClick={() => {
              if (onSelectConference) onSelectConference('SET-2026')
            }}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="craft-status-pill pill-blue">
                  <span className="status-dot-6px" />
                  <span>Sắp mở nhận bài</span>
                </span>
                <span className="font-mono-code text-[11px] font-bold text-slate-400">
                  SET-2026
                </span>
              </div>

              <div>
                <h3 className="text-sm font-bold text-slate-900 leading-snug">
                  Hội nghị Khoa học Công nghệ & Môi trường Xanh
                </h3>
                <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-1.5">
                  <Building size={12} />
                  <span>Trường Đại học Bách Khoa</span>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 text-xs text-slate-600 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1 text-[11px] text-slate-500">
                    <Calendar size={12} />
                    <span>Hạn nộp bài:</span>
                  </span>
                  <strong className="text-slate-800 tabular-nums">
                    20/12/2026
                  </strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1 text-[11px] text-slate-500">
                    <MapPin size={12} />
                    <span>Địa điểm:</span>
                  </span>
                  <span className="font-medium text-slate-800">
                    TP. Hồ Chí Minh
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-[11px] text-slate-500">
                Chuyên đề: Green Tech, IoT, Renewable
              </span>
              <span className="font-semibold text-[#1E40AF] inline-flex items-center gap-1">
                <span>Xem chi tiết</span>
                <ArrowRight size={12} />
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Topics Chips Section */}
      <div className="craft-surface p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
            <Sparkles size={13} className="text-purple-600" />
            <span>Chủ đề Nghiên cứu Đang được Quan tâm (Trending Topics)</span>
          </h2>
          <span className="text-[11px] text-slate-500">
            Cập nhật theo dữ liệu nộp bản thảo
          </span>
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          {[
            'Generative AI & LLMs',
            'Computer Vision',
            'Zero-Trust Architecture',
            'Smart Cities & Urban Mobility',
            'Dynamic Forensic Watermarking',
            'Medical Natural Language Processing',
            'Blockchain Security',
            'Green Computing',
          ].map((topic) => (
            <span
              key={topic}
              className="px-3 py-1 rounded-full bg-slate-100 hover:bg-blue-50 hover:text-[#1E40AF] text-slate-700 font-medium cursor-pointer transition-colors"
            >
              #{topic}
            </span>
          ))}
        </div>
      </div>

      {/* Recent Publications Section */}
      <div className="craft-surface p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <BookOpen size={16} className="text-[#1E40AF]" />
              <span>Nghiên cứu Mới Công bố Gần đây (Open Access Publications)</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Các bài báo đã vượt qua quy trình phản biện nghiêm ngặt và được xuất bản kỷ yếu
            </p>
          </div>
        </div>

        <div className="space-y-4 text-xs">
          <div className="p-4 rounded-xl border border-slate-100 hover:border-slate-200 bg-white transition-all space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-mono-code text-[11px] font-bold text-[#1E40AF]">
                DOI: 10.1145/3698421.3698433
              </span>
              <span className="craft-status-pill pill-emerald text-[10px]">
                <span className="status-dot-6px" />
                <span>Open Access</span>
              </span>
            </div>
            <h3 className="text-sm font-bold text-slate-900">
              Kiến trúc Zero-Trust và Thủy vân Số động bảo vệ Bản thảo Khoa học
            </h3>
            <p className="text-slate-600 line-clamp-2">
              Nghiên cứu đề xuất giải pháp toàn diện ngăn ngừa rò rỉ bản thảo chưa công bố trong hệ thống hội thảo thông qua mã hóa quyền truy cập theo phiên và nhúng watermark thích ứng...
            </p>
            <div className="pt-1 text-[11px] text-slate-500">
              Tác giả: <strong>TS. Trần Minh Tuấn</strong>, <strong>GS. Lê Hoàng Nam</strong> (HUCE) • Hội thảo ICAIDS 2026
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

