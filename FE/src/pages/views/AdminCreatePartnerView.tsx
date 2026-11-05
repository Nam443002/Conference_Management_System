import React, { useState } from 'react'
import { ArrowLeft, Shield, Sparkles, CheckCircle2 } from 'lucide-react'

interface AdminCreatePartnerViewProps {
  onBackToAccounts?: () => void
}

export const AdminCreatePartnerView: React.FC<AdminCreatePartnerViewProps> = ({
  onBackToAccounts,
}) => {
  const [formData, setFormData] = useState({
    fullName: 'GS. Lê Hoàng Nam',
    email: 'nam.lh@huce.edu.vn',
    organization: 'Đại học Xây dựng Hà Nội (HUCE)',
    phone: '0912 345 678',
    conferenceQuota: '5',
    tokenQuota: '500,000',
    validUntil: '31/12/2027',
    requireTwoFactor: true,
  })

  const [submitted, setSubmitted] = useState(false)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitted(true)
    setTimeout(() => {
      alert(`Đã cấp tài khoản Partner Owner thành công cho: ${formData.fullName} (${formData.email})`)
      if (onBackToAccounts) onBackToAccounts()
    }, 800)
  }

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="view-header-bar">
        <div>
          <div className="text-xs text-slate-500 mb-1 flex items-center gap-1.5">
            <span>Super Admin</span>
            <span>/</span>
            <span>Quản trị Partner</span>
          </div>
          <h1 className="view-title-main">Cấp Tài khoản Partner Mới</h1>
          <p className="view-sub-text">
            Thiết lập đơn vị đăng cai tổ chức, quyền quản lý hội thảo và định mức tài nguyên AI.
          </p>
        </div>
        <div className="view-header-actions">
          {onBackToAccounts && (
            <button
              type="button"
              className="btn-secondary-craft"
              onClick={onBackToAccounts}
            >
              <ArrowLeft size={14} />
              <span>← Quay lại danh sách</span>
            </button>
          )}
        </div>
      </div>

      {/* 70/30 Balanced Layout */}
      <div className="layout-70-30">
        {/* Left: 70% Form Area */}
        <form onSubmit={handleSubmit} className="craft-surface main-column-form">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              Thông tin Đại diện Đối tác & Hạn mức Cấp phát
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tài khoản này sẽ được cấp quyền Owner điều hành các hội thảo khoa học của đơn vị.
            </p>
          </div>

          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Họ và tên đại diện *
                </label>
                <input
                  type="text"
                  required
                  className="w-full p-2.5 rounded-lg border border-slate-200 text-xs text-slate-900 focus:ring-1 focus:ring-[#1E40AF] outline-none"
                  value={formData.fullName}
                  onChange={(e) =>
                    setFormData({ ...formData, fullName: e.target.value })
                  }
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Email học thuật (.edu/.vn) *
                </label>
                <input
                  type="email"
                  required
                  className="w-full p-2.5 rounded-lg border border-slate-200 font-mono-code text-xs text-slate-900 focus:ring-1 focus:ring-[#1E40AF] outline-none"
                  value={formData.email}
                  onChange={(e) =>
                    setFormData({ ...formData, email: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Đơn vị công tác / Viện / Trường *
                </label>
                <input
                  type="text"
                  required
                  className="w-full p-2.5 rounded-lg border border-slate-200 text-xs text-slate-900 focus:ring-1 focus:ring-[#1E40AF] outline-none"
                  value={formData.organization}
                  onChange={(e) =>
                    setFormData({ ...formData, organization: e.target.value })
                  }
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Số điện thoại liên hệ *
                </label>
                <input
                  type="text"
                  required
                  className="w-full p-2.5 rounded-lg border border-slate-200 tabular-nums text-xs text-slate-900 focus:ring-1 focus:ring-[#1E40AF] outline-none"
                  value={formData.phone}
                  onChange={(e) =>
                    setFormData({ ...formData, phone: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Hạn mức hội thảo (Quota)
                </label>
                <select
                  className="w-full p-2.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-900 outline-none"
                  value={formData.conferenceQuota}
                  onChange={(e) =>
                    setFormData({ ...formData, conferenceQuota: e.target.value })
                  }
                >
                  <option value="3">3 hội thảo / năm</option>
                  <option value="5">5 hội thảo / năm</option>
                  <option value="10">10 hội thảo / năm</option>
                  <option value="unlimited">Không giới hạn</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Quota AI Token / tháng
                </label>
                <input
                  type="text"
                  className="w-full p-2.5 rounded-lg border border-slate-200 tabular-nums text-xs text-slate-900 outline-none"
                  value={formData.tokenQuota}
                  onChange={(e) =>
                    setFormData({ ...formData, tokenQuota: e.target.value })
                  }
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Thời hạn hiệu lực
                </label>
                <input
                  type="text"
                  className="w-full p-2.5 rounded-lg border border-slate-200 tabular-nums text-xs text-slate-900 outline-none"
                  value={formData.validUntil}
                  onChange={(e) =>
                    setFormData({ ...formData, validUntil: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between mt-2">
              <div className="flex items-center gap-2">
                <Shield size={16} className="text-[#1E40AF]" />
                <div>
                  <div className="font-semibold text-slate-800">
                    Bắt buộc xác thực hai yếu tố (2FA)
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Áp dụng mã xác thực TOTP (Google Authenticator) khi đăng nhập tài khoản Partner
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={formData.requireTwoFactor}
                onChange={(e) =>
                  setFormData({ ...formData, requireTwoFactor: e.target.checked })
                }
                className="w-4 h-4 text-[#1E40AF] rounded border-slate-300"
              />
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
              {onBackToAccounts && (
                <button
                  type="button"
                  className="btn-secondary-craft"
                  onClick={onBackToAccounts}
                >
                  Hủy bỏ
                </button>
              )}
              <button
                type="submit"
                disabled={submitted}
                className="btn-primary-craft ml-auto"
              >
                <CheckCircle2 size={14} />
                <span>
                  {submitted
                    ? 'Đang cấp tài khoản...'
                    : 'Cấp tài khoản & Gửi email kích hoạt'}
                </span>
              </button>
            </div>
          </div>
        </form>

        {/* Right: 30% Sticky Guidance Sidebar */}
        <div className="sidebar-guidance-sticky">
          <div className="craft-surface guidance-box">
            <div className="guidance-title">
              <Shield size={14} className="text-[#1E40AF]" />
              <span>Quyền hạn Partner Owner</span>
            </div>
            <p className="guidance-text">
              Partner Owner có toàn quyền quản lý các hội thảo thuộc phạm vi tổ chức được giao, bao gồm duyệt quyền nộp bài, phân công phản biện kín và phê duyệt quyết định xuất bản kỷ yếu.
            </p>
            <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-200/70 text-[11px] text-[#1E40AF] leading-relaxed">
              Mật khẩu khởi tạo ngẫu nhiên và liên kết xác thực 2FA sẽ được gửi bảo mật trực tiếp tới hòm thư học thuật của đại diện.
            </div>
          </div>

          <div className="craft-surface guidance-box">
            <div className="guidance-title">
              <Sparkles size={14} className="text-purple-600" />
              <span>Chính sách Token AI & Forensic Watermark</span>
            </div>
            <p className="guidance-text">
              Định ngạch Token AI được phân bổ tự động cho các tác vụ tóm tắt bài báo, trích xuất thực thể khoa học và kiểm tra trùng lặp bản thảo theo chuẩn IEEE/ACM.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

