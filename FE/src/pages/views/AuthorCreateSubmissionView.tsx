import React, { useRef, useState } from 'react'
import {
  FileText,
  UploadCloud,
  Shield,
  HelpCircle,
  ArrowRight,
  ArrowLeft,
  FileCheck,
} from 'lucide-react'
import {
  documentsApi,
  extractApiError,
  type StoredDocumentDto,
} from '../../api/documentsApi'

interface AuthorCreateSubmissionViewProps {
  onBackToPortal?: () => void
}

export const AuthorCreateSubmissionView: React.FC<
  AuthorCreateSubmissionViewProps
> = ({ onBackToPortal }) => {
  const [formData, setFormData] = useState({
    conference: 'VCAI-2026',
    track: 'ai-ml',
    title:
      'Nghiên cứu Ứng dụng Mô hình Transformer trong Phân tích Hồ sơ Y tế Tiếng Việt',
    abstract:
      'Bài báo tập trung vào việc tiền huấn luyện và tinh chỉnh các mô hình Transformer trên tập ngữ liệu y khoa lâm sàng tiếng Việt. Chúng tôi đề xuất kiến trúc thích ứng kết hợp cơ chế chú ý phân tầng nhằm cải thiện độ chính xác phân loại bệnh án và bảo vệ quyền riêng tư người bệnh.',
    keywords: 'Transformer, Healthcare NLP, Clinical Records, Deep Learning',
    agreeEthics: true,
  })

  const fileInputRef = useRef<HTMLInputElement>(null)
  const [uploadedDoc, setUploadedDoc] = useState<StoredDocumentDto | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleFileSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setIsUploading(true)
    setUploadError(null)
    try {
      const stored = await documentsApi.uploadPdf(file)
      setUploadedDoc(stored)
    } catch (err) {
      setUploadError(extractApiError(err, 'Tải tệp PDF lên thất bại.').message)
    } finally {
      setIsUploading(false)
    }
  }

  const handleSaveDraft = () => {
    alert('Đã lưu bản nháp thành công! Bạn có thể tiếp tục hoàn thiện bất kỳ lúc nào.')
  }

  const handleNextStep = (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)
    setTimeout(() => {
      setIsSubmitting(false)
      alert(
        'Đã lưu thông tin Bước 1! Đang chuyển tiếp sang Bước 2: Danh sách Đồng tác giả.'
      )
    }, 600)
  }

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="view-header-bar">
        <div>
          <div className="text-xs text-slate-500 mb-1 flex items-center gap-1.5">
            <span>Tác giả</span>
            <span>/</span>
            <span>Hội thảo VCAI 2026</span>
          </div>
          <h1 className="view-title-main">Quy trình Nộp Bản thảo Mới (Submission Wizard)</h1>
          <p className="view-sub-text">
            Hoàn thiện 4 bước để gửi bài báo tham dự hội thảo khoa học chuẩn quốc tế.
          </p>
        </div>
        <div className="view-header-actions">
          {onBackToPortal && (
            <button
              type="button"
              className="btn-secondary-craft"
              onClick={onBackToPortal}
            >
              <ArrowLeft size={14} />
              <span>← Quay lại Cổng thông tin</span>
            </button>
          )}
        </div>
      </div>

      {/* 4-Step Connected Stepper */}
      <div className="craft-surface stepper-container-craft">
        <div className="stepper-flex-row">
          <div className="stepper-item-wrap">
            <span className="step-circle step-circle-active">1</span>
            <span className="step-label-active">1. Thông tin chung & PDF</span>
          </div>
          <div className="step-divider-line" />

          <div className="stepper-item-wrap opacity-60">
            <span className="step-circle step-circle-upcoming">2</span>
            <span className="step-label-upcoming">2. Đồng tác giả</span>
          </div>
          <div className="step-divider-line" />

          <div className="stepper-item-wrap opacity-60">
            <span className="step-circle step-circle-upcoming">3</span>
            <span className="step-label-upcoming">3. Tùy chọn thẩm định</span>
          </div>
          <div className="step-divider-line" />

          <div className="stepper-item-wrap opacity-60">
            <span className="step-circle step-circle-upcoming">4</span>
            <span className="step-label-upcoming">4. Xác nhận & Cam kết</span>
          </div>
        </div>
      </div>

      {/* 70/30 Balanced Layout */}
      <div className="layout-70-30">
        {/* Left: 70% Form Area */}
        <form onSubmit={handleNextStep} className="craft-surface main-column-form">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              Bước 1: Thông tin Bài báo & Tải tệp Bản thảo
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Vui lòng điền đầy đủ metadata và tải bản thảo ở định dạng PDF đã được ẩn danh.
            </p>
          </div>

          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Chọn Hội thảo dự thi *
                </label>
                <select
                  className="w-full p-2.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-900 outline-none"
                  value={formData.conference}
                  onChange={(e) =>
                    setFormData({ ...formData, conference: e.target.value })
                  }
                >
                  <option value="VCAI-2026">
                    VCAI 2026 - Hội thảo Trí tuệ Nhân tạo Việt Nam 2026
                  </option>
                  <option value="ICAIDS-2026">
                    ICAIDS 2026 - Hội thảo Quốc tế về AI & Chuyển đổi số
                  </option>
                  <option value="SET-2026">
                    SET 2026 - Hội nghị Khoa học Công nghệ Môi trường Xanh
                  </option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Chuyên đề nghiên cứu (Track) *
                </label>
                <select
                  className="w-full p-2.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-900 outline-none"
                  value={formData.track}
                  onChange={(e) =>
                    setFormData({ ...formData, track: e.target.value })
                  }
                >
                  <option value="ai-ml">
                    Track 1: Trí tuệ Nhân tạo & Học máy chuyên sâu
                  </option>
                  <option value="cv">Track 2: Thị giác máy tính & Xử lý ảnh</option>
                  <option value="nlp">Track 3: Xử lý ngôn ngữ tự nhiên (NLP)</option>
                  <option value="security">
                    Track 4: An toàn mạng & Kiến trúc Zero-Trust
                  </option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Tiêu đề bài báo khoa học (Title) *
              </label>
              <input
                type="text"
                required
                className="w-full p-2.5 rounded-lg border border-slate-200 text-xs text-slate-900 outline-none focus:ring-1 focus:ring-[#1E40AF]"
                value={formData.title}
                onChange={(e) =>
                  setFormData({ ...formData, title: e.target.value })
                }
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Tóm tắt toàn văn (Full Abstract) *
              </label>
              <textarea
                rows={4}
                required
                className="w-full p-2.5 rounded-lg border border-slate-200 text-xs text-slate-900 outline-none focus:ring-1 focus:ring-[#1E40AF] leading-relaxed"
                value={formData.abstract}
                onChange={(e) =>
                  setFormData({ ...formData, abstract: e.target.value })
                }
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Từ khóa nghiên cứu (Keywords - cách nhau bằng dấu phẩy) *
              </label>
              <input
                type="text"
                required
                className="w-full p-2.5 rounded-lg border border-slate-200 text-xs text-slate-900 outline-none focus:ring-1 focus:ring-[#1E40AF]"
                value={formData.keywords}
                onChange={(e) =>
                  setFormData({ ...formData, keywords: e.target.value })
                }
              />
            </div>

            {/* Clean File Upload Dropzone */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Tải lên tệp bản thảo PDF (Full Paper PDF) *
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,application/pdf"
                className="hidden"
                onChange={handleFileSelected}
              />
              <div
                className="p-6 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-slate-50 transition-colors flex flex-col items-center justify-center text-center cursor-pointer"
                onClick={() => !isUploading && fileInputRef.current?.click()}
              >
                <div className="w-10 h-10 rounded-full bg-blue-50 text-[#1E40AF] flex items-center justify-center mb-2">
                  <UploadCloud size={20} />
                </div>
                <div className="font-semibold text-slate-800 text-xs">
                  {isUploading
                    ? 'Đang tải tệp PDF lên máy chủ...'
                    : uploadedDoc
                      ? `${uploadedDoc.originalFileName} (${(uploadedDoc.length / (1024 * 1024)).toFixed(2)} MB)`
                      : 'Bấm để chọn tệp PDF bản thảo'}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  Định dạng cho phép: .PDF • Dung lượng tối đa: 25 MB
                </div>
                {uploadedDoc && (
                  <div className="mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-semibold">
                    <FileCheck size={13} />
                    <span>Đã lưu lên hệ thống • ID: {uploadedDoc.id}</span>
                  </div>
                )}
                {uploadError && (
                  <div className="mt-2.5 text-[11px] font-semibold text-red-700">
                    {uploadError}
                  </div>
                )}
              </div>
            </div>

            {/* Commitment Checkbox */}
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-100 flex items-start gap-2.5 mt-2">
              <input
                type="checkbox"
                id="ethicsCheck"
                checked={formData.agreeEthics}
                onChange={(e) =>
                  setFormData({ ...formData, agreeEthics: e.target.checked })
                }
                className="w-4 h-4 text-[#1E40AF] rounded border-slate-300 mt-0.5"
                required
              />
              <label htmlFor="ethicsCheck" className="text-[11px] text-slate-700 leading-relaxed">
                Tôi cam kết công trình này chưa từng được công bố tại bất kỳ hội thảo hoặc tạp chí nào khác, và bản nộp PDF này hoàn toàn không chứa thông tin danh tính tác giả tuân thủ quy chuẩn phản biện kín Double-blind.
              </label>
            </div>

            {/* Bottom Actions */}
            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
              <button
                type="button"
                className="btn-secondary-craft"
                onClick={handleSaveDraft}
              >
                Lưu bản nháp (Draft)
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="btn-primary-craft ml-auto"
              >
                <span>
                  {isSubmitting
                    ? 'Đang chuyển bước...'
                    : 'Tiếp tục: Bước 2 (Đồng tác giả)'}
                </span>
                <ArrowRight size={13} />
              </button>
            </div>
          </div>
        </form>

        {/* Right: 30% Sticky Sidebar */}
        <div className="sidebar-guidance-sticky">
          <div className="craft-surface guidance-box">
            <div className="guidance-title">
              <FileText size={14} className="text-[#1E40AF]" />
              <span>Quy định Định dạng Bản thảo</span>
            </div>
            <p className="guidance-text">
              Bản thảo phải định dạng theo chuẩn IEEE 2 cột, khổ giấy A4. Độ dài tối đa 8 trang đối với Regular Paper (bao gồm bảng biểu và tài liệu tham khảo).
            </p>
          </div>

          <div className="craft-surface guidance-box">
            <div className="guidance-title">
              <Shield size={14} className="text-amber-600" />
              <span>Quy tắc Ẩn danh (Double-Blind)</span>
            </div>
            <p className="guidance-text">
              Tuyệt đối không đưa tên tác giả, học hàm, đơn vị công tác, email hoặc phần cảm ơn (Acknowledgments) vào trong tệp PDF ở vòng nộp bài đầu tiên.
            </p>
          </div>

          <div className="craft-surface guidance-box">
            <div className="guidance-title">
              <HelpCircle size={14} className="text-purple-600" />
              <span>Bảo vệ Thủy vân Số động</span>
            </div>
            <p className="guidance-text">
              Khi được chuyển cho hội đồng phản biện, mỗi trang bản thảo sẽ tự động được đóng dấu watermark định danh reviewer để ngăn ngừa sao chép bản quyền.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
