import React, { useState } from 'react'
import { Settings, Sparkles, Shield, Check } from 'lucide-react'
import { TopHeader } from '../layouts/TopHeader'

export const SettingsPage: React.FC = () => {
  const [similarityThreshold, setSimilarityThreshold] = useState(15)
  const [autoMatchReviewers, setAutoMatchReviewers] = useState(true)
  const [aiSummaryModel, setAiSummaryModel] = useState('Gemini 1.5 Pro')
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    setToastMessage('Đã lưu cấu hình hệ thống và tham số AI thành công!')
    setTimeout(() => setToastMessage(null), 3000)
  }

  return (
    <>
      <TopHeader
        title="Cài đặt hệ thống"
        subtitle="Quản lý cấu hình hội thảo, tham số AI và phân quyền người dùng"
        showSearch={false}
      />

      <div className="page-container">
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

        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* General Conference Info */}
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">
                <Settings size={18} color="#2563eb" />
                <span>Thông tin hội thảo ICSE 2026</span>
              </h2>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 500, color: '#334155', marginBottom: '6px' }}>
                  Tên hội thảo
                </label>
                <input
                  type="text"
                  defaultValue="Hội nghị Quốc tế về Công nghệ Phần mềm & Trí tuệ Nhân tạo 2026"
                  style={{ width: '100%', padding: '9px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '13px' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 500, color: '#334155', marginBottom: '6px' }}>
                  Mã định danh
                </label>
                <input
                  type="text"
                  defaultValue="ICSE 2026"
                  style={{ width: '100%', padding: '9px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '13px' }}
                />
              </div>
            </div>
          </div>

          {/* AI Configuration */}
          <div className="card">
            <div className="card-header">
              <h2 className="card-title" style={{ color: '#2563eb' }}>
                <Sparkles size={18} />
                <span>Cấu hình tích hợp AI (Gemini & Matching Engine)</span>
              </h2>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 500, color: '#334155', marginBottom: '6px' }}>
                  Mô hình AI trích xuất và tóm tắt
                </label>
                <select
                  value={aiSummaryModel}
                  onChange={(e) => setAiSummaryModel(e.target.value)}
                  style={{ width: '100%', maxWidth: '340px', padding: '9px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '13px' }}
                >
                  <option value="Gemini 1.5 Pro">Google Gemini 1.5 Pro</option>
                  <option value="Gemini 1.5 Flash">Google Gemini 1.5 Flash (Nhanh)</option>
                  <option value="BERT Multilingual">BERT Multilingual Local Model</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 500, color: '#334155', marginBottom: '6px' }}>
                  Ngưỡng cảnh báo trùng lặp nội dung ({similarityThreshold}%)
                </label>
                <input
                  type="range"
                  min="5"
                  max="40"
                  value={similarityThreshold}
                  onChange={(e) => setSimilarityThreshold(Number(e.target.value))}
                  style={{ width: '100%', maxWidth: '340px', accentColor: '#2563eb' }}
                />
                <span style={{ fontSize: '12px', color: '#64748b', marginLeft: '12px' }}>
                  Hệ thống sẽ gắn cờ cảnh báo khi tỷ lệ vượt quá {similarityThreshold}%
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <input
                  type="checkbox"
                  id="autoMatch"
                  checked={autoMatchReviewers}
                  onChange={(e) => setAutoMatchReviewers(e.target.checked)}
                  style={{ width: '16px', height: '16px', accentColor: '#2563eb' }}
                />
                <label htmlFor="autoMatch" style={{ fontSize: '13px', color: '#334155', cursor: 'pointer' }}>
                  Tự động đề xuất hội đồng phản biện ngay khi tác giả nạp bài hoàn tất
                </label>
              </div>
            </div>
          </div>

          {/* Security & Access */}
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">
                <Shield size={18} color="#2563eb" />
                <span>Bảo mật & Phân quyền</span>
              </h2>
            </div>
            <p style={{ fontSize: '13px', color: '#64748b' }}>
              Chính sách phản biện giấu tên (Double-blind review) đang được kích hoạt cho toàn bộ các track. Tác giả không thấy thông tin phản biện và ngược lại.
            </p>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
            <button type="submit" className="btn btn-primary" style={{ padding: '10px 24px' }}>
              Lưu thay đổi
            </button>
          </div>
        </form>
      </div>
    </>
  )
}
