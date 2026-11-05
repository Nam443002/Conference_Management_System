import React, { useState } from 'react'
import { Check, Clock, Info, ShieldCheck, ArrowLeft, ArrowRight } from 'lucide-react'

interface OrganizerCreateConferenceViewProps {
  onBackToOverview?: () => void
}

export const OrganizerCreateConferenceView: React.FC<
  OrganizerCreateConferenceViewProps
> = ({ onBackToOverview }) => {
  const [timeline, setTimeline] = useState({
    submissionOpen: '01/10/2026 00:00 GMT+7',
    submissionDeadline: '15/11/2026 23:59 GMT+7',
    reviewDeadline: '30/11/2026',
    cameraReadyDeadline: '15/12/2026',
    conferenceDate: '20/01/2027',
    reviewMode: 'double-blind',
  })

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="view-header-bar">
        <div>
          <div className="text-xs text-slate-500 mb-1 flex items-center gap-1.5">
            <span>Partner Hub</span>
            <span>/</span>
            <span>Quản trị Hội thảo</span>
          </div>
          <h1 className="view-title-main">Thiết lập Hội thảo Mới</h1>
          <p className="view-sub-text">
            Khởi tạo các thông số kỹ thuật, chuyên đề và mốc thời hạn nhận bài cho hội thảo.
          </p>
        </div>
        <div className="view-header-actions">
          {onBackToOverview && (
            <button
              type="button"
              className="btn-secondary-craft"
              onClick={onBackToOverview}
            >
              <ArrowLeft size={14} />
              <span>← Quay lại Bàn làm việc</span>
            </button>
          )}
        </div>
      </div>

      {/* Slender Horizontal Connected Stepper (6 Steps) */}
      <div className="craft-surface stepper-container-craft">
        <div className="stepper-flex-row">
          {/* Step 1: Done */}
          <div className="stepper-item-wrap">
            <span className="step-circle step-circle-done">
              <Check size={12} />
            </span>
            <span className="step-label-done">1. Thông tin chung</span>
          </div>
          <div className="step-divider-line step-divider-done" />

          {/* Step 2: Done */}
          <div className="stepper-item-wrap">
            <span className="step-circle step-circle-done">
              <Check size={12} />
            </span>
            <span className="step-label-done">2. Chủ đề & Tracks</span>
          </div>
          <div className="step-divider-line step-divider-done" />

          {/* Step 3: Active */}
          <div className="stepper-item-wrap">
            <span className="step-circle step-circle-active">3</span>
            <span className="step-label-active">3. Mốc thời gian (Timeline)</span>
          </div>
          <div className="step-divider-line" />

          {/* Step 4: Upcoming */}
          <div className="stepper-item-wrap opacity-60">
            <span className="step-circle step-circle-upcoming">4</span>
            <span className="step-label-upcoming">4. Tiêu chí phản biện</span>
          </div>
          <div className="step-divider-line" />

          {/* Step 5: Upcoming */}
          <div className="stepper-item-wrap opacity-60">
            <span className="step-circle step-circle-upcoming">5</span>
            <span className="step-label-upcoming">5. Quyền nộp bài</span>
          </div>
          <div className="step-divider-line" />

          {/* Step 6: Upcoming */}
          <div className="stepper-item-wrap opacity-60">
            <span className="step-circle step-circle-upcoming">6</span>
            <span className="step-label-upcoming">6. Hoàn tất</span>
          </div>
        </div>
      </div>

      {/* 70/30 Balanced Layout */}
      <div className="layout-70-30">
        {/* Left: 70% Form Area */}
        <div className="craft-surface main-column-form">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              Bước 3: Mốc Thời gian Nộp & Phản biện Bản thảo
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Thiết lập các mốc khóa sổ tự động để bảo đảm kỷ luật học thuật chuẩn quốc tế.
            </p>
          </div>

          <div className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Thời điểm mở nhận bài (Submission Opens) *
              </label>
              <input
                type="text"
                className="w-full p-2.5 rounded-lg border border-slate-200 tabular-nums text-xs text-slate-900 outline-none focus:ring-1 focus:ring-[#1E40AF]"
                value={timeline.submissionOpen}
                onChange={(e) =>
                  setTimeline({ ...timeline, submissionOpen: e.target.value })
                }
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Hạn nộp bản thảo (Deadline) *
                </label>
                <input
                  type="text"
                  className="w-full p-2.5 rounded-lg border border-slate-200 tabular-nums font-semibold text-rose-600 text-xs outline-none focus:ring-1 focus:ring-rose-500"
                  value={timeline.submissionDeadline}
                  onChange={(e) =>
                    setTimeline({
                      ...timeline,
                      submissionDeadline: e.target.value,
                    })
                  }
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Hạn trả kết quả phản biện *
                </label>
                <input
                  type="text"
                  className="w-full p-2.5 rounded-lg border border-slate-200 tabular-nums text-xs text-slate-900 outline-none focus:ring-1 focus:ring-[#1E40AF]"
                  value={timeline.reviewDeadline}
                  onChange={(e) =>
                    setTimeline({ ...timeline, reviewDeadline: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Hạn nộp bản sửa đổi cuối cùng (Camera-Ready)
                </label>
                <input
                  type="text"
                  className="w-full p-2.5 rounded-lg border border-slate-200 tabular-nums text-xs text-slate-900 outline-none focus:ring-1 focus:ring-[#1E40AF]"
                  value={timeline.cameraReadyDeadline}
                  onChange={(e) =>
                    setTimeline({
                      ...timeline,
                      cameraReadyDeadline: e.target.value,
                    })
                  }
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Ngày khai mạc hội thảo
                </label>
                <input
                  type="text"
                  className="w-full p-2.5 rounded-lg border border-slate-200 tabular-nums text-xs text-slate-900 outline-none focus:ring-1 focus:ring-[#1E40AF]"
                  value={timeline.conferenceDate}
                  onChange={(e) =>
                    setTimeline({ ...timeline, conferenceDate: e.target.value })
                  }
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Phương thức phản biện (Review Mode)
              </label>
              <select
                className="w-full p-2.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-900 outline-none"
                value={timeline.reviewMode}
                onChange={(e) =>
                  setTimeline({ ...timeline, reviewMode: e.target.value })
                }
              >
                <option value="double-blind">
                  Double-blind (Phản biện kín hai chiều - Che danh tính tác giả & reviewer)
                </option>
                <option value="single-blind">
                  Single-blind (Phản biện kín một chiều - Reviewer biết tác giả)
                </option>
                <option value="open">Open Peer Review (Phản biện công khai)</option>
              </select>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
              <button
                type="button"
                className="btn-secondary-craft"
                onClick={() => alert('Quay lại Bước 2: Chủ đề & Tracks')}
              >
                ← Quay lại Bước 2
              </button>
              <button
                type="button"
                className="btn-primary-craft"
                onClick={() =>
                  alert('Đã lưu cấu hình Mốc thời gian! Tiếp tục sang Bước 4 (Tiêu chí phản biện).')
                }
              >
                <span>Tiếp tục: Bước 4 (Tiêu chí)</span>
                <ArrowRight size={13} />
              </button>
            </div>
          </div>
        </div>

        {/* Right: 30% Sticky Guidance Sidebar */}
        <div className="sidebar-guidance-sticky">
          <div className="craft-surface guidance-box">
            <div className="guidance-title">
              <Clock size={14} className="text-[#1E40AF]" />
              <span>Hướng dẫn Chuẩn hóa Deadline</span>
            </div>
            <p className="guidance-text">
              Khoảng cách tối thiểu giữa <strong>Hạn nộp bài</strong> và{' '}
              <strong>Trả kết quả phản biện</strong> khuyến nghị là 14 ngày để
              hội đồng phản biện kín có đủ thời gian thẩm định học thuật sâu.
            </p>
            <div className="p-3 rounded-lg bg-blue-50 border border-blue-200/70 text-[11px] text-[#1E40AF] leading-relaxed flex items-start gap-2">
              <Info size={14} className="shrink-0 mt-0.5" />
              <span>
                Hệ thống sẽ tự động khóa cổng nộp bản thảo mới ngay khi đồng hồ
                bước qua 23:59:59 của ngày deadline.
              </span>
            </div>
          </div>

          <div className="craft-surface guidance-box">
            <div className="guidance-title">
              <ShieldCheck size={14} className="text-emerald-700" />
              <span>Bảo vệ với Forensic Watermark</span>
            </div>
            <p className="guidance-text">
              Mọi bản thảo PDF phân bổ tới reviewer sẽ tự động được đóng dấu thủy vân số động ghi nhận danh tính người đọc để phòng chống lộ lọt công trình.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

