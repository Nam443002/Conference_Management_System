import React from 'react'
import {
  ArrowLeft,
  FileText,
  Download,
  Check,
  CheckCircle2,
  Calendar,
  Building,
  HelpCircle,
  PlusCircle,
} from 'lucide-react'

interface ConferenceDetailViewProps {
  paperId?: string
  onBackToPortal?: () => void
  onNavigateToSubmit?: () => void
}

export const ConferenceDetailView: React.FC<ConferenceDetailViewProps> = ({
  paperId = 'VCAI-2026-0842',
  onBackToPortal,
  onNavigateToSubmit,
}) => {
  return (
    <div className="space-y-6">
      {/* Top Header & Breadcrumb */}
      <div className="view-header-bar">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
            {onBackToPortal && (
              <button
                type="button"
                className="hover:text-slate-900 flex items-center gap-1 font-semibold text-[#1E40AF]"
                onClick={onBackToPortal}
              >
                <ArrowLeft size={13} />
                <span>Cổng thông tin</span>
              </button>
            )}
            <span>/</span>
            <span className="font-mono-code font-bold text-slate-900">
              {paperId}
            </span>
            <span>/</span>
            <span>Chi tiết Hội thảo & Thẩm định</span>
          </div>
          <h1 className="view-title-main">
            Hội thảo Trí tuệ Nhân tạo Việt Nam 2026 (VCAI 2026)
          </h1>
          <p className="view-sub-text">
            Hội thảo chuyên sâu về AI, Computer Vision và Kiến trúc Hệ thống An toàn
          </p>
        </div>

        <div className="view-header-actions">
          <button
            type="button"
            className="btn-secondary-craft"
            onClick={() =>
              alert(`Mở Secure Viewer cho bài báo ${paperId} kèm dấu thủy vân số độc bản.`)
            }
          >
            <FileText size={14} />
            <span>Đọc với Secure Viewer</span>
          </button>
          {onNavigateToSubmit && (
            <button
              type="button"
              className="btn-primary-craft"
              onClick={onNavigateToSubmit}
            >
              <PlusCircle size={14} />
              <span>Nộp bản thảo mới</span>
            </button>
          )}
        </div>
      </div>

      {/* Subtle Notice Banner */}
      <div className="subtle-callout-emerald">
        <div className="flex items-center gap-2 text-emerald-900 font-medium">
          <Calendar size={16} className="text-emerald-700 shrink-0" />
          <span>
            Hội thảo đang trong giai đoạn tiếp nhận bản thảo toàn văn (Full Paper) đến hết ngày <strong>15/11/2026</strong>.
          </span>
        </div>
        <span className="text-[11px] font-semibold text-emerald-800 tabular-nums">
          Còn 13 ngày
        </span>
      </div>

      {/* 11-Stage Connected Progress Stepper */}
      <div className="craft-surface stepper-container-craft">
        <div className="stepper-flex-row">
          <div className="stepper-item-wrap">
            <span className="step-circle step-circle-done">
              <Check size={12} />
            </span>
            <span className="step-label-done">1. Nộp bài</span>
          </div>
          <div className="step-divider-line step-divider-done" />

          <div className="stepper-item-wrap">
            <span className="step-circle step-circle-done">
              <Check size={12} />
            </span>
            <span className="step-label-done">2. Screening</span>
          </div>
          <div className="step-divider-line step-divider-done" />

          <div className="stepper-item-wrap">
            <span className="step-circle step-circle-active">3</span>
            <span className="step-label-active">3. Đang phản biện kín</span>
          </div>
          <div className="step-divider-line" />

          <div className="stepper-item-wrap opacity-60">
            <span className="step-circle step-circle-upcoming">4</span>
            <span className="step-label-upcoming">4. Yêu cầu sửa đổi</span>
          </div>
          <div className="step-divider-line" />

          <div className="stepper-item-wrap opacity-60">
            <span className="step-circle step-circle-upcoming">5</span>
            <span className="step-label-upcoming">5. Xuất bản chính thức</span>
          </div>
        </div>
      </div>

      {/* 70/30 Balanced Layout */}
      <div className="layout-70-30">
        {/* Left: 70% Area */}
        <div className="space-y-6">
          {/* Paper Metadata Card */}
          <div className="craft-surface p-6 space-y-4">
            <div className="flex items-start justify-between">
              <span className="craft-status-pill pill-amber">
                <span className="status-dot-6px" />
                <span>Đang phản biện kín (Double-blind)</span>
              </span>
              <span className="font-mono-code text-xs text-slate-500 tabular-nums">
                v1.2 • 28/10/2026
              </span>
            </div>

            <div>
              <h2 className="text-lg font-bold text-slate-900 leading-snug">
                Kiến trúc Zero-Trust và Watermark Động bảo vệ Bản thảo Khoa học trong Môi trường Quản lý Đa Hội thảo
              </h2>
              <div className="text-xs text-slate-600 mt-2 flex items-center gap-2">
                <span>Tác giả:</span>
                <strong>TS. Trần Minh Tuấn</strong>,{' '}
                <strong>GS. Lê Hoàng Nam</strong> (Đại học Xây dựng Hà Nội)
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 text-xs text-slate-700 leading-relaxed border border-slate-100 space-y-1">
              <div className="font-bold text-slate-900 uppercase tracking-wider text-[11px]">
                Tóm tắt công trình (Abstract):
              </div>
              <p>
                Bài báo đề xuất mô hình phân quyền bảo mật Zero-Trust kết hợp kỹ thuật thủy vân số động (Dynamic Forensic Watermarking) phục vụ nền tảng quản lý hội thảo khoa học ConferenceAI. Giải pháp bảo đảm dữ liệu bản thảo chưa công bố không thể bị trích xuất hoặc lưu hành trái phép, đồng thời duy trì tính minh bạch và bảo mật hai chiều cho toàn bộ quy trình phản biện độc lập.
              </p>
            </div>
          </div>

          {/* Peer Review Evaluation Box */}
          <div className="craft-surface p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Đánh giá của Hội đồng Phản biện (2/2)
                </h3>
                <span className="text-[11px] text-slate-500">
                  Hai phản biện viên độc lập đã gửi phiếu nhận xét
                </span>
              </div>
              <span className="craft-status-pill pill-emerald tabular-nums font-bold">
                <span className="status-dot-6px" />
                <span>Điểm TB: 8.5 / 10</span>
              </span>
            </div>

            <div className="space-y-4 text-xs">
              <div className="border-b border-slate-100 pb-3 space-y-1">
                <div className="flex justify-between font-bold text-slate-900">
                  <span>Phản biện viên #1 (Reviewer A - Ẩn danh)</span>
                  <span className="tabular-nums text-slate-700">Điểm: 8.5/10</span>
                </div>
                <p className="text-slate-600 leading-relaxed">
                  "Bài báo có tính ứng dụng cao, giải quyết trúng vấn đề nhức nhối về rò rỉ ý tưởng khoa học. Đề nghị tác giả bổ sung thực nghiệm đo lường hiệu năng khi render watermark đè lên tệp PDF 50 trang có nhiều hình vector phức tạp."
                </p>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between font-bold text-slate-900">
                  <span>Phản biện viên #2 (Reviewer B - Ẩn danh)</span>
                  <span className="tabular-nums text-slate-700">Điểm: 8.5/10</span>
                </div>
                <p className="text-slate-600 leading-relaxed">
                  "Phương pháp rõ ràng, cấu trúc mạch lạc, mã nguồn thực nghiệm đầy đủ. Đồng ý đề xuất chấp nhận (Accept) sau khi tác giả phản hồi ý kiến của phản biện 1 trong bản sửa đổi cuối cùng."
                </p>
              </div>
            </div>
          </div>

          {/* Subtle Inline Status Banners - No Giant Dashed Boxes */}
          <div className="space-y-3">
            <div className="subtle-callout-emerald">
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-emerald-700 shrink-0" />
                <span>
                  Không có cảnh báo xung đột lợi ích (No Conflict of Interest) nào phát sinh trên bản thảo này.
                </span>
              </div>
              <span className="text-[11px] font-mono-code text-emerald-800 font-semibold">
                Audit Verified
              </span>
            </div>

            <div className="subtle-callout-slate">
              <div className="flex items-center gap-2">
                <HelpCircle size={16} className="text-slate-400 shrink-0" />
                <span>
                  Chưa có yêu cầu phúc khảo hoặc khiếu nại nào đối với kết quả phản biện này.
                </span>
              </div>
              <span className="text-[11px] text-slate-500 font-medium">
                Trạng thái ổn định
              </span>
            </div>
          </div>
        </div>

        {/* Right: 30% Sticky Sidebar */}
        <div className="sidebar-guidance-sticky">
          <div className="craft-surface guidance-box">
            <div className="guidance-title">
              <Calendar size={14} className="text-[#1E40AF]" />
              <span>Mốc Thời gian VCAI 2026</span>
            </div>
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-50">
                <span className="text-slate-500">Hạn nộp bản thảo:</span>
                <strong className="text-rose-600 tabular-nums">15/11/2026</strong>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-50">
                <span className="text-slate-500">Thông báo kết quả:</span>
                <strong className="text-slate-800 tabular-nums">30/11/2026</strong>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-50">
                <span className="text-slate-500">Nộp bản hoàn thiện:</span>
                <strong className="text-slate-800 tabular-nums">15/12/2026</strong>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500">Khai mạc hội thảo:</span>
                <strong className="text-slate-800 tabular-nums">20/01/2027</strong>
              </div>
            </div>
          </div>

          <div className="craft-surface guidance-box">
            <div className="guidance-title">
              <Building size={14} className="text-[#1E40AF]" />
              <span>Ban Tổ chức & Mẫu Bản thảo</span>
            </div>
            <p className="guidance-text">
              Hội thảo áp dụng quy chuẩn xuất bản kỷ yếu IEEE Conference Proceedings. Vui lòng tải mẫu bản thảo chuẩn trước khi định dạng bài nộp.
            </p>
            <div className="space-y-2 pt-1">
              <button
                type="button"
                className="btn-secondary-craft w-full justify-center text-xs"
                onClick={() => alert('Đang tải IEEE Template (.DOCX)...')}
              >
                <Download size={13} />
                <span>Tải Mẫu IEEE Template (.DOCX)</span>
              </button>
              <button
                type="button"
                className="btn-secondary-craft w-full justify-center text-xs"
                onClick={() => alert('Đang tải IEEE LaTeX Template (.ZIP)...')}
              >
                <Download size={13} />
                <span>Tải Gói LaTeX Template (.ZIP)</span>
              </button>
            </div>
          </div>

          {onNavigateToSubmit && (
            <button
              type="button"
              className="btn-primary-craft w-full justify-center py-2.5 text-xs"
              onClick={onNavigateToSubmit}
            >
              <PlusCircle size={14} />
              <span>Nộp bài cho VCAI 2026 ngay</span>
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
