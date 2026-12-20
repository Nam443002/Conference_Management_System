import React from 'react'
import {
  Users,
  Calendar,
  FileText,
  Cpu,
  Download,
  TrendingUp,
  ArrowUpRight,
  ShieldCheck,
  Clock,
} from 'lucide-react'
import { useToast } from '../../components/ui/ToastProvider'

interface AdminOverviewViewProps {
  onNavigateToAccounts?: () => void
}

export const AdminOverviewView: React.FC<AdminOverviewViewProps> = ({
  onNavigateToAccounts,
}) => {
  const toast = useToast()

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="view-header-bar">
        <div>
          <h1 className="view-title-main">Tổng quan Hệ thống (Super Admin)</h1>
          <p className="view-sub-text">
            Giám sát toàn diện tài khoản, các đơn vị tổ chức, hội thảo và tài nguyên AI.
          </p>
        </div>
        <div className="view-header-actions">
          <button
            type="button"
            className="btn-secondary-craft"
            onClick={() => toast.info('Chức năng hiện chưa khả dụng.')}
          >
            <Download size={14} />
            <span>Xuất báo cáo hệ thống</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Metric Cards - Strictly max 4 per row */}
      <div className="kpi-metric-grid">
        {/* Card 1: Users */}
        <div className="craft-surface kpi-card">
          <div className="kpi-top-row">
            <span className="flex items-center gap-1.5">
              <Users size={14} className="text-slate-400" />
              <span>Tài khoản người dùng</span>
            </span>
            <span className="kpi-trend-pill kpi-trend-emerald tabular-nums">
              +12.4% tháng này
            </span>
          </div>
          <div className="kpi-value-main tabular-nums">2,840</div>
          <div className="kpi-footer-breakdown">
            <span>
              Partner: <strong className="text-slate-800 tabular-nums">48</strong>
            </span>
            <span>•</span>
            <span>
              Tác giả: <strong className="text-slate-800 tabular-nums">1,920</strong>
            </span>
            <span>•</span>
            <span>
              Khóa: <strong className="text-rose-600 tabular-nums">14</strong>
            </span>
          </div>
        </div>

        {/* Card 2: Conferences */}
        <div className="craft-surface kpi-card">
          <div className="kpi-top-row">
            <span className="flex items-center gap-1.5">
              <Calendar size={14} className="text-slate-400" />
              <span>Hội thảo trực thuộc</span>
            </span>
            <span className="kpi-trend-pill kpi-trend-blue">
              19 đang nhận bài
            </span>
          </div>
          <div className="kpi-value-main tabular-nums">32</div>
          <div className="kpi-footer-breakdown">
            <span>
              Đã công bố: <strong className="text-slate-800 tabular-nums">8</strong>
            </span>
            <span>•</span>
            <span>
              Đang phản biện: <strong className="text-slate-800 tabular-nums">5</strong>
            </span>
          </div>
        </div>

        {/* Card 3: Submissions */}
        <div className="craft-surface kpi-card">
          <div className="kpi-top-row">
            <span className="flex items-center gap-1.5">
              <FileText size={14} className="text-slate-400" />
              <span>Tổng bài báo nộp</span>
            </span>
            <span className="kpi-trend-pill kpi-trend-emerald tabular-nums">
              +142 tuần này
            </span>
          </div>
          <div className="kpi-value-main tabular-nums">1,420</div>
          <div className="kpi-footer-breakdown">
            <span>
              Chấp nhận:{' '}
              <strong className="text-emerald-700 tabular-nums">28.1%</strong>
            </span>
            <span>•</span>
            <span>
              Xuất bản: <strong className="text-slate-800 tabular-nums">398</strong>
            </span>
          </div>
        </div>

        {/* Card 4: AI Resources */}
        <div className="craft-surface kpi-card">
          <div className="kpi-top-row">
            <span className="flex items-center gap-1.5">
              <Cpu size={14} className="text-purple-600" />
              <span>AI Quota & Lưu trữ</span>
            </span>
            <span className="kpi-trend-pill kpi-trend-purple font-mono-code">
              Claude 3.5 Sonnet
            </span>
          </div>
          <div className="kpi-value-main tabular-nums text-purple-700">
            1.42M <span className="text-xs font-normal text-slate-500">tok</span>
          </div>
          <div className="kpi-footer-breakdown">
            <span>
              Dung lượng:{' '}
              <strong className="text-slate-800 tabular-nums">
                162.4 GB / 500 GB
              </strong>
            </span>
          </div>
        </div>
      </div>

      {/* Flat SVG Charts Row - Zero Clutter Gridlines */}
      <div className="charts-grid-2col">
        {/* Chart 1: Conference Status Distribution */}
        <div className="craft-surface chart-card-box">
          <div className="chart-card-header">
            <div>
              <h2 className="chart-card-title">Phân bổ Trạng thái Hội thảo</h2>
              <span className="chart-card-subtitle">
                Đo lường chu kỳ vòng đời của các hội thảo
              </span>
            </div>
            <span className="text-xs text-slate-500 tabular-nums font-semibold">
              Tổng 32 hội thảo
            </span>
          </div>

          <div className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-medium text-slate-700">
                <span>Đang mở nộp bài (SubmissionOpen)</span>
                <span className="tabular-nums font-bold text-slate-900">
                  19 hội thảo (59.4%)
                </span>
              </div>
              <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden">
                <div
                  className="bg-[#1E40AF] h-full rounded-full"
                  style={{ width: '59.4%' }}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-medium text-slate-700">
                <span>Đã xuất bản (Published)</span>
                <span className="tabular-nums font-bold text-slate-900">
                  8 hội thảo (25.0%)
                </span>
              </div>
              <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden">
                <div
                  className="bg-emerald-600 h-full rounded-full"
                  style={{ width: '25.0%' }}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-medium text-slate-700">
                <span>Đang phản biện kín (Reviewing)</span>
                <span className="tabular-nums font-bold text-slate-900">
                  5 hội thảo (15.6%)
                </span>
              </div>
              <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden">
                <div
                  className="bg-amber-500 h-full rounded-full"
                  style={{ width: '15.6%' }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Chart 2: Submissions by Month (2026) */}
        <div className="craft-surface chart-card-box">
          <div className="chart-card-header">
            <div>
              <h2 className="chart-card-title">Bài công bố theo tháng (2026)</h2>
              <span className="chart-card-subtitle">
                Tốc độ tiếp nhận bản thảo các tháng gần nhất
              </span>
            </div>
            <span className="kpi-trend-pill kpi-trend-emerald flex items-center gap-1">
              <TrendingUp size={12} />
              <span>Xu hướng tăng</span>
            </span>
          </div>

          {/* Clean Flat Bar Chart without distracting lines */}
          <div className="h-44 flex items-end justify-between gap-4 pt-4 px-3">
            <div className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
              <span className="text-[11px] font-bold text-slate-700 tabular-nums">
                42
              </span>
              <div
                className="w-full max-w-[36px] bg-blue-100 rounded-t-md hover:bg-[#1E40AF] transition-colors"
                style={{ height: '35%' }}
              />
              <span className="text-[11px] font-medium text-slate-500">T7</span>
            </div>
            <div className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
              <span className="text-[11px] font-bold text-slate-700 tabular-nums">
                68
              </span>
              <div
                className="w-full max-w-[36px] bg-blue-200 rounded-t-md hover:bg-[#1E40AF] transition-colors"
                style={{ height: '52%' }}
              />
              <span className="text-[11px] font-medium text-slate-500">T8</span>
            </div>
            <div className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
              <span className="text-[11px] font-bold text-slate-700 tabular-nums">
                94
              </span>
              <div
                className="w-full max-w-[36px] bg-blue-300 rounded-t-md hover:bg-[#1E40AF] transition-colors"
                style={{ height: '70%' }}
              />
              <span className="text-[11px] font-medium text-slate-500">T9</span>
            </div>
            <div className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
              <span className="text-[11px] font-bold text-[#1E40AF] tabular-nums">
                138
              </span>
              <div
                className="w-full max-w-[36px] bg-[#1E40AF] rounded-t-md shadow-sm"
                style={{ height: '95%' }}
              />
              <span className="text-[11px] font-bold text-[#1E40AF]">T10</span>
            </div>
          </div>
        </div>
      </div>

      {/* System Status & Recent Log Items */}
      <div className="craft-surface p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Hoạt động Hệ thống & Bảo mật Gần đây
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Nhật ký kiểm toán truy cập bảo mật và cấp phát tài nguyên
            </p>
          </div>
          {onNavigateToAccounts && (
            <button
              type="button"
              className="text-xs font-semibold text-[#1E40AF] hover:underline flex items-center gap-1"
              onClick={onNavigateToAccounts}
            >
              <span>Xem danh sách tài khoản</span>
              <ArrowUpRight size={13} />
            </button>
          )}
        </div>

        <div className="space-y-3 text-xs">
          <div className="flex items-center justify-between py-2 border-b border-slate-50">
            <div className="flex items-center gap-3">
              <ShieldCheck size={16} className="text-emerald-600" />
              <div>
                <span className="font-semibold text-slate-900">
                  Xác thực chữ ký số bản thảo SUB-2026-0842 thành công
                </span>
                <div className="text-[11px] text-slate-500">
                  Người thực hiện: GS. Lê Hoàng Nam • IP: 14.241.138.45
                </div>
              </div>
            </div>
            <span className="craft-status-pill pill-emerald tabular-nums">
              <span className="status-dot-6px" />
              <span>Đã xác minh</span>
            </span>
          </div>

          <div className="flex items-center justify-between py-2">
            <div className="flex items-center gap-3">
              <Clock size={16} className="text-blue-600" />
              <div>
                <span className="font-semibold text-slate-900">
                  Tự động lưu trữ sao lưu dữ liệu hội thảo VCAI 2026
                </span>
                <div className="text-[11px] text-slate-500">
                  Hệ thống tự động Snapshot • Dung lượng: 4.8 GB
                </div>
              </div>
            </div>
            <span className="craft-status-pill pill-blue tabular-nums">
              <span className="status-dot-6px" />
              <span>Hoàn tất</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

