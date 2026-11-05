import React from 'react'
import {
  FileText,
  Clock,
  CheckCircle,
  AlertCircle,
  Download,
  PlusCircle,
  ListOrdered,
  ArrowRight,
  Bot,
} from 'lucide-react'

interface OrganizerOverviewViewProps {
  onNavigateToCreateConference?: () => void
  onNavigateToSubmissions?: () => void
}

export const OrganizerOverviewView: React.FC<OrganizerOverviewViewProps> = ({
  onNavigateToCreateConference,
  onNavigateToSubmissions,
}) => {
  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="view-header-bar">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
            <span>Hội thảo ICAIDS 2026</span>
            <span>/</span>
            <span className="text-slate-800 font-semibold">
              Bàn làm việc Ban tổ chức
            </span>
          </div>
          <h1 className="view-title-main">Tổng quan Tiến độ Hội thảo</h1>
          <p className="view-sub-text">
            Theo dõi lượng nộp bản thảo, tiến trình phản biện kín và phân bổ chuyên đề.
          </p>
        </div>
        <div className="view-header-actions">
          <button
            type="button"
            className="btn-secondary-craft"
            onClick={() => alert('Đang xuất tuyển tập Kỷ yếu (PDF / e-Book)...')}
          >
            <Download size={14} />
            <span>Xuất Kỷ yếu</span>
          </button>
          {onNavigateToSubmissions && (
            <button
              type="button"
              className="btn-secondary-craft"
              onClick={onNavigateToSubmissions}
            >
              <ListOrdered size={14} />
              <span>Quản lý bài gửi</span>
            </button>
          )}
          {onNavigateToCreateConference && (
            <button
              type="button"
              className="btn-primary-craft"
              onClick={onNavigateToCreateConference}
            >
              <PlusCircle size={14} />
              <span>+ Thiết lập Hội thảo</span>
            </button>
          )}
        </div>
      </div>

      {/* 4 KPI Metric Cards */}
      <div className="kpi-metric-grid">
        {/* Metric 1 */}
        <div className="craft-surface kpi-card">
          <div className="kpi-top-row">
            <span className="flex items-center gap-1.5">
              <FileText size={14} className="text-slate-400" />
              <span>Tổng bản thảo nhận</span>
            </span>
            <span className="kpi-trend-pill kpi-trend-emerald tabular-nums">
              +14% tuần này
            </span>
          </div>
          <div className="kpi-value-main tabular-nums">142</div>
          <div className="kpi-footer-breakdown">
            <span>
              Đã screening:{' '}
              <strong className="text-slate-800 tabular-nums">128</strong>
            </span>
            <span>•</span>
            <span>
              Chờ duyệt:{' '}
              <strong className="text-amber-600 tabular-nums">14</strong>
            </span>
          </div>
        </div>

        {/* Metric 2 */}
        <div className="craft-surface kpi-card">
          <div className="kpi-top-row">
            <span className="flex items-center gap-1.5">
              <Clock size={14} className="text-amber-500" />
              <span>Đang phản biện kín</span>
            </span>
            <span className="kpi-trend-pill kpi-trend-amber">Double-blind</span>
          </div>
          <div className="kpi-value-main tabular-nums">56</div>
          <div className="kpi-footer-breakdown">
            <span>
              Đã trả kết quả:{' '}
              <strong className="text-emerald-700 tabular-nums">
                84/112 (75%)
              </strong>
            </span>
          </div>
        </div>

        {/* Metric 3 */}
        <div className="craft-surface kpi-card">
          <div className="kpi-top-row">
            <span className="flex items-center gap-1.5">
              <CheckCircle size={14} className="text-emerald-600" />
              <span>Đã chấp nhận (Accept)</span>
            </span>
            <span className="kpi-trend-pill kpi-trend-blue tabular-nums">
              Tỷ lệ 28.1%
            </span>
          </div>
          <div className="kpi-value-main tabular-nums">40</div>
          <div className="kpi-footer-breakdown">
            <span>
              Sửa đổi (Rev):{' '}
              <strong className="text-amber-600 tabular-nums">18</strong>
            </span>
            <span>•</span>
            <span>
              Từ chối: <strong className="text-rose-600 tabular-nums">46</strong>
            </span>
          </div>
        </div>

        {/* Metric 4 */}
        <div className="craft-surface kpi-card">
          <div className="kpi-top-row">
            <span className="flex items-center gap-1.5">
              <AlertCircle size={14} className="text-rose-500" />
              <span>Thời hạn còn lại</span>
            </span>
            <span className="kpi-trend-pill kpi-trend-rose">Khóa nộp bài</span>
          </div>
          <div className="kpi-value-main tabular-nums">
            13 <span className="text-xs font-normal text-slate-500">ngày</span>
          </div>
          <div className="kpi-footer-breakdown">
            <span>
              Hạn chót:{' '}
              <strong className="text-slate-800 tabular-nums">15/11/2026</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Subtle Alert Callout for Screening */}
      <div className="subtle-callout-amber">
        <div className="flex items-center gap-2.5">
          <AlertCircle size={16} className="text-amber-600 shrink-0" />
          <span className="font-medium text-amber-900">
            Có 14 bản thảo mới nộp đang chờ Screening sơ bộ trước khi phân công phản biện kín.
          </span>
        </div>
        {onNavigateToSubmissions && (
          <button
            type="button"
            className="text-xs font-bold text-amber-900 hover:underline inline-flex items-center gap-1"
            onClick={onNavigateToSubmissions}
          >
            <span>Duyệt ngay</span>
            <ArrowRight size={13} />
          </button>
        )}
      </div>

      {/* 2 SVG Charts Grid */}
      <div className="charts-grid-2col">
        {/* Chart 1 */}
        <div className="craft-surface chart-card-box">
          <div className="chart-card-header">
            <div>
              <h2 className="chart-card-title">Tiến độ Phản biện theo tuần</h2>
              <span className="chart-card-subtitle">
                Số lượng bài nộp hoàn tất vòng đánh giá kín
              </span>
            </div>
            <span className="text-xs text-slate-500 tabular-nums">
              Đơn vị: Bản thảo
            </span>
          </div>

          <div className="h-44 flex items-end justify-between gap-4 pt-4 px-3">
            <div className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
              <span className="text-[11px] font-bold text-slate-700 tabular-nums">
                18
              </span>
              <div
                className="w-full max-w-[42px] bg-slate-200 rounded-t-md hover:bg-[#1E40AF]"
                style={{ height: '30%' }}
              />
              <span className="text-[11px] font-medium text-slate-500">
                Tuần 1
              </span>
            </div>
            <div className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
              <span className="text-[11px] font-bold text-slate-700 tabular-nums">
                34
              </span>
              <div
                className="w-full max-w-[42px] bg-slate-300 rounded-t-md hover:bg-[#1E40AF]"
                style={{ height: '52%' }}
              />
              <span className="text-[11px] font-medium text-slate-500">
                Tuần 2
              </span>
            </div>
            <div className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
              <span className="text-[11px] font-bold text-slate-700 tabular-nums">
                56
              </span>
              <div
                className="w-full max-w-[42px] bg-blue-300 rounded-t-md hover:bg-[#1E40AF]"
                style={{ height: '75%' }}
              />
              <span className="text-[11px] font-medium text-slate-500">
                Tuần 3
              </span>
            </div>
            <div className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
              <span className="text-[11px] font-bold text-[#1E40AF] tabular-nums">
                84
              </span>
              <div
                className="w-full max-w-[42px] bg-[#1E40AF] rounded-t-md shadow-sm"
                style={{ height: '98%' }}
              />
              <span className="text-[11px] font-bold text-[#1E40AF]">
                Tuần 4
              </span>
            </div>
          </div>
        </div>

        {/* Chart 2 */}
        <div className="craft-surface chart-card-box">
          <div className="chart-card-header">
            <div>
              <h2 className="chart-card-title">Phân bổ Chủ đề theo AI</h2>
              <span className="chart-card-subtitle">
                Phân loại tự động theo nội dung tóm tắt công trình
              </span>
            </div>
            <span className="craft-status-pill pill-purple font-mono-code text-[11px]">
              <Bot size={12} />
              <span>Auto-tagging</span>
            </span>
          </div>

          <div className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-slate-700">
                  Trí tuệ Nhân tạo & Học máy
                </span>
                <span className="font-bold text-slate-900 tabular-nums">
                  64 bài (45.1%)
                </span>
              </div>
              <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                <div
                  className="bg-[#1E40AF] h-full rounded-full"
                  style={{ width: '45.1%' }}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-slate-700">
                  An toàn Thông tin & Bảo mật Bản thảo
                </span>
                <span className="font-bold text-slate-900 tabular-nums">
                  46 bài (32.4%)
                </span>
              </div>
              <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                <div
                  className="bg-purple-600 h-full rounded-full"
                  style={{ width: '32.4%' }}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-slate-700">
                  Chuyển đổi số & Dữ liệu lớn
                </span>
                <span className="font-bold text-slate-900 tabular-nums">
                  32 bài (22.5%)
                </span>
              </div>
              <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                <div
                  className="bg-emerald-600 h-full rounded-full"
                  style={{ width: '22.5%' }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

