import React, { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  Download,
  Edit,
  FileText,
  Maximize2,
  Sparkles,
  RotateCw,
  Copy,
  AlertTriangle,
  Check,
} from 'lucide-react'
import { papersApi } from '../api/papersApi'
import { aiApi } from '../api/aiApi'
import { reviewsApi } from '../api/reviewsApi'
import type { PaperItem } from '../types/paper'

export const PaperDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const [paper, setPaper] = useState<PaperItem | null>(null)
  const [activeTab, setActiveTab] = useState<'abstract' | 'history' | 'comments'>('abstract')
  const [isSummarizing, setIsSummarizing] = useState(false)
  const [copied, setCopied] = useState(false)
  const [invitedIds, setInvitedIds] = useState<string[]>([])
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  useEffect(() => {
    const fetchPaper = async () => {
      const data = await papersApi.getById(id || 'SUB-0128')
      setPaper(data)
    }
    fetchPaper()
  }, [id])

  if (!paper) {
    return (
      <div className="page-container" style={{ padding: '60px', textAlign: 'center' }}>
        <p style={{ color: '#64748b' }}>Đang nạp chi tiết bài nộp...</p>
      </div>
    )
  }

  const handleCopySummary = () => {
    if (paper.aiSummary) {
      navigator.clipboard.writeText(paper.aiSummary)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  const handleReSummarize = async () => {
    setIsSummarizing(true)
    try {
      const res = await aiApi.summarizePaper(paper.id)
      setPaper({ ...paper, aiSummary: res.summary })
      showToast('Đã làm mới bản tóm tắt học thuật bằng AI!')
    } finally {
      setIsSummarizing(false)
    }
  }

  const handleInvite = async (reviewerId: string, reviewerName: string) => {
    await reviewsApi.inviteReviewer(reviewerId, paper.id)
    setInvitedIds([...invitedIds, reviewerId])
    showToast(`Đã gửi thư mời phản biện tới ${reviewerName}!`)
  }

  const showToast = (msg: string) => {
    setToastMessage(msg)
    setTimeout(() => setToastMessage(null), 3000)
  }

  return (
    <div style={{ backgroundColor: '#f8fafc', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Toast */}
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

      {/* Top Banner Navigation */}
      <div
        style={{
          backgroundColor: '#ffffff',
          borderBottom: '1px solid #e2e8f0',
          padding: '14px 36px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
          <Link to="/submissions" style={{ color: '#2563eb', textDecoration: 'none', fontWeight: 500 }}>
            Bài nộp
          </Link>
          <span style={{ color: '#94a3b8' }}>/</span>
          <span style={{ color: '#64748b' }}>{paper.code}</span>
        </div>

        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            onClick={() => showToast(`Bắt đầu tải tệp ${paper.pdfFileName || 'SUB_0128.pdf'}...`)}
            className="btn btn-secondary btn-sm"
          >
            <Download size={15} />
            <span>Tải PDF</span>
          </button>
          <button
            onClick={() => showToast('Mở cửa sổ chỉnh sửa thông tin bài viết')}
            className="btn btn-primary btn-sm"
          >
            <Edit size={15} />
            <span>Chỉnh sửa</span>
          </button>
        </div>
      </div>

      {/* Main Body */}
      <div className="page-container" style={{ flex: 1, paddingBottom: '60px' }}>
        {/* Paper Title Header */}
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 700, color: '#0f172a', lineHeight: 1.35 }}>
            {paper.title}
          </h1>
        </div>

        {/* 2 Columns Layout */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1.3fr) minmax(0, 1fr)',
            gap: '24px',
            alignItems: 'start',
          }}
        >
          {/* Left Column: Metadata, Preview, Abstract */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {/* Information Card */}
            <div className="card">
              <h3 style={{ fontSize: '15px', fontWeight: 600, color: '#0f172a', marginBottom: '14px' }}>
                Thông tin bài viết
              </h3>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px', color: '#334155' }}>
                {paper.authorDetails ? (
                  paper.authorDetails.map((a, i) => (
                    <div key={i}>
                      • <strong>{a.name}</strong> – {a.affiliation}
                    </div>
                  ))
                ) : (
                  <div>• {typeof paper.authors === 'string' ? paper.authors : paper.authors.join(', ')}</div>
                )}
              </div>

              <div style={{ marginTop: '16px', fontSize: '13px', color: '#64748b' }}>
                Ngày nộp: <strong style={{ color: '#0f172a' }}>{paper.submissionDate}</strong>
              </div>

              {paper.keywords && (
                <div style={{ marginTop: '16px' }}>
                  <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '8px' }}>Từ khóa:</div>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {paper.keywords.map((kw, i) => (
                      <span key={i} className="badge badge-gray" style={{ fontSize: '12px', padding: '4px 10px' }}>
                        {kw}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Document PDF Preview */}
            <div className="card">
              <h3 style={{ fontSize: '15px', fontWeight: 600, color: '#0f172a', marginBottom: '14px' }}>
                Bản xem trước tài liệu (PDF)
              </h3>

              <div
                style={{
                  backgroundColor: '#f1f5f9',
                  borderRadius: '10px',
                  padding: '40px 20px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '12px',
                  minHeight: '220px',
                  border: '1px dashed #cbd5e1',
                }}
              >
                <div
                  style={{
                    width: '64px',
                    height: '64px',
                    borderRadius: '50%',
                    backgroundColor: '#fee2e2',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#ef4444',
                  }}
                >
                  <FileText size={32} />
                </div>

                <div style={{ textAlign: 'center' }}>
                  <p style={{ fontWeight: 600, color: '#0f172a', fontSize: '14px' }}>
                    {paper.pdfFileName || 'SUB_0128_Paper_Final.pdf'}
                  </p>
                  <p style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                    Kích thước file: {paper.pdfFileSize || '4.8 MB'}
                  </p>
                </div>

                <button
                  onClick={() => showToast('Mở trình xem tài liệu toàn màn hình...')}
                  className="btn btn-secondary btn-sm"
                  style={{ marginTop: '8px', backgroundColor: '#ffffff' }}
                >
                  <Maximize2 size={14} />
                  <span>Xem toàn màn hình</span>
                </button>
              </div>
            </div>

            {/* Abstract and Tabs Card */}
            <div className="card" style={{ padding: '0', overflow: 'hidden' }}>
              <div
                style={{
                  display: 'flex',
                  borderBottom: '1px solid #e2e8f0',
                  backgroundColor: '#fafbfc',
                }}
              >
                <button
                  onClick={() => setActiveTab('abstract')}
                  style={{
                    padding: '12px 20px',
                    fontSize: '13px',
                    fontWeight: 600,
                    border: 'none',
                    background: 'none',
                    cursor: 'pointer',
                    color: activeTab === 'abstract' ? '#2563eb' : '#64748b',
                    borderBottom: activeTab === 'abstract' ? '2px solid #2563eb' : '2px solid transparent',
                  }}
                >
                  Nội dung (Abstract)
                </button>
                <button
                  onClick={() => setActiveTab('history')}
                  style={{
                    padding: '12px 20px',
                    fontSize: '13px',
                    fontWeight: 600,
                    border: 'none',
                    background: 'none',
                    cursor: 'pointer',
                    color: activeTab === 'history' ? '#2563eb' : '#64748b',
                    borderBottom: activeTab === 'history' ? '2px solid #2563eb' : '2px solid transparent',
                  }}
                >
                  Lịch sử chỉnh sửa
                </button>
                <button
                  onClick={() => setActiveTab('comments')}
                  style={{
                    padding: '12px 20px',
                    fontSize: '13px',
                    fontWeight: 600,
                    border: 'none',
                    background: 'none',
                    cursor: 'pointer',
                    color: activeTab === 'comments' ? '#2563eb' : '#64748b',
                    borderBottom: activeTab === 'comments' ? '2px solid #2563eb' : '2px solid transparent',
                  }}
                >
                  Bình luận nội bộ
                </button>
              </div>

              <div style={{ padding: '24px' }}>
                {activeTab === 'abstract' && (
                  <div>
                    <h4 style={{ fontSize: '14px', fontWeight: 600, color: '#0f172a', marginBottom: '10px' }}>
                      Tóm tắt (Abstract) bài báo khoa học:
                    </h4>
                    <p style={{ fontSize: '14px', lineHeight: 1.7, color: '#334155' }}>
                      {paper.abstract ||
                        'Sự bùng nổ của các thiết bị Internet vạn vật (IoT) mang lại nhiều tiện ích vượt trội nhưng đồng thời cũng mở ra nhiều nguy cơ tấn công an ninh mạng. Bài báo này đề xuất giải pháp phát hiện mã độc IoT dựa trên mô hình học sâu Transformer cải tiến hiệu năng. Bằng cách điều chỉnh cơ chế chú ý (attention mechanism) tinh gọn, mô hình giảm tải độ phức tạp tính toán nhưng vẫn giữ nguyên độ chính xác cao trong quá trình phân tích hành vi gói tin mạng trên thiết bị biên. Thử nghiệm trên tập dữ liệu chuẩn chứng minh mô hình tối ưu hơn các phương pháp truyền thống đáng kể...'}
                    </p>
                  </div>
                )}

                {activeTab === 'history' && (
                  <div style={{ fontSize: '13px', color: '#475569', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div>• <strong>Phiên bản 1.0 (v1)</strong>: Nạp file ban đầu ngày 15/08/2026 bởi TS. Nguyễn Minh Tuấn.</div>
                    <div>• <strong>AI Processing</strong>: Trích xuất nội dung và phân loại tự động bởi hệ thống AI lúc 10:15 15/08/2026.</div>
                  </div>
                )}

                {activeTab === 'comments' && (
                  <div style={{ fontSize: '13px', color: '#64748b' }}>
                    Chưa có bình luận nội bộ nào từ ban thư ký hội thảo.
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: AI Insights Panel */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div className="ai-panel">
              <div className="ai-panel-header">
                <Sparkles size={18} />
                <span>Trợ lý Học thuật AI Insights</span>
              </div>

              <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
                {/* AI Summary Card */}
                <div
                  style={{
                    backgroundColor: '#fafbfc',
                    border: '1px solid #e2e8f0',
                    borderRadius: '10px',
                    padding: '16px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#2563eb', fontWeight: 600, fontSize: '14px', marginBottom: '8px' }}>
                    <Sparkles size={16} />
                    <span>Tóm tắt tự động bài viết</span>
                  </div>

                  <p style={{ fontSize: '13px', lineHeight: 1.6, color: '#334155' }}>
                    {paper.aiSummary ||
                      'Bài viết trình bày kiến trúc phát hiện mã độc IoT tối ưu bằng cách cải tiến mô hình học sâu Transformer. Đóng góp chính gồm (1) Giảm tải cơ chế Self-Attention để chạy mượt mà trên Edge Computing, và (2) Đạt độ chính xác 98.6% trên tập mẫu độc hại, vượt trội so với các mô hình CNN/RNN truyền thống về mặt thời gian đáp ứng thực tế.'}
                  </p>

                  <div style={{ display: 'flex', gap: '10px', marginTop: '14px' }}>
                    <button
                      onClick={handleReSummarize}
                      disabled={isSummarizing}
                      className="btn btn-secondary btn-sm"
                      style={{ fontSize: '12px' }}
                    >
                      <RotateCw size={12} className={isSummarizing ? 'spin' : ''} />
                      <span>{isSummarizing ? 'Đang tóm tắt...' : 'Tóm tắt lại'}</span>
                    </button>
                    <button
                      onClick={handleCopySummary}
                      className="btn btn-secondary btn-sm"
                      style={{ fontSize: '12px' }}
                    >
                      <Copy size={12} />
                      <span>{copied ? 'Đã sao chép!' : 'Sao chép'}</span>
                    </button>
                  </div>
                </div>

                {/* Topic Classification */}
                <div>
                  <h4 style={{ fontSize: '13px', fontWeight: 600, color: '#0f172a', marginBottom: '10px' }}>
                    Phân loại chủ đề đề xuất
                  </h4>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {paper.topicPredictions ? (
                      paper.topicPredictions.map((tp, idx) => (
                        <span
                          key={idx}
                          style={{
                            backgroundColor: idx === 0 ? '#eff6ff' : idx === 1 ? '#ecfdf5' : '#f1f5f9',
                            color: idx === 0 ? '#1d4ed8' : idx === 1 ? '#047857' : '#475569',
                            border: `1px solid ${idx === 0 ? '#bfdbfe' : idx === 1 ? '#a7f3d0' : '#e2e8f0'}`,
                            padding: '4px 10px',
                            borderRadius: '6px',
                            fontSize: '12px',
                            fontWeight: 600,
                          }}
                        >
                          {tp.topic} {tp.percentage}%
                        </span>
                      ))
                    ) : (
                      <>
                        <span className="badge badge-blue">Học máy 85%</span>
                        <span className="badge badge-green">Bảo mật 10%</span>
                        <span className="badge badge-gray">Khác 5%</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Reviewer Suggestions */}
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px', fontWeight: 600, color: '#0f172a' }}>
                      <Sparkles size={16} color="#2563eb" />
                      <span>Gợi ý phản biện phù hợp (AI)</span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {(paper.suggestedReviewers || []).map((rev) => {
                      const isInvited = invitedIds.includes(rev.id)
                      return (
                        <div
                          key={rev.id}
                          style={{
                            border: '1px solid #e2e8f0',
                            borderRadius: '10px',
                            padding: '14px',
                            backgroundColor: '#ffffff',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '10px',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                              <img
                                src={rev.avatar || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80'}
                                alt={rev.name}
                                style={{ width: '38px', height: '38px', borderRadius: '50%', objectFit: 'cover' }}
                              />
                              <div>
                                <h5 style={{ fontSize: '14px', fontWeight: 600, color: '#0f172a' }}>
                                  {rev.name}
                                </h5>
                                <p style={{ fontSize: '11px', color: '#64748b' }}>
                                  {rev.title}
                                </p>
                              </div>
                            </div>

                            <button
                              disabled={isInvited}
                              onClick={() => handleInvite(rev.id, rev.name)}
                              className={`btn ${isInvited ? 'btn-secondary' : 'btn-primary'} btn-sm`}
                              style={{ fontSize: '12px', padding: '4px 10px' }}
                            >
                              {isInvited ? 'Đã mời' : 'Mời phản biện'}
                            </button>
                          </div>

                          {/* Match Bar */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <span style={{ fontSize: '11px', color: '#64748b', minWidth: '70px' }}>
                              Độ tương hợp:
                            </span>
                            <div className="progress-track" style={{ height: '6px' }}>
                              <div
                                className="progress-fill"
                                style={{ width: `${rev.matchPercentage}%` }}
                              />
                            </div>
                            <span style={{ fontSize: '12px', fontWeight: 600, color: '#2563eb' }}>
                              {rev.matchPercentage}%
                            </span>
                            <span style={{ fontSize: '11px', color: rev.hasSlot ? '#059669' : '#dc2626', display: 'flex', alignItems: 'center', gap: '4px' }}>
                              • {rev.hasSlot ? 'Còn slot' : 'Đã đầy'}
                            </span>
                          </div>

                          {/* Reason */}
                          <div
                            style={{
                              backgroundColor: '#f8fafc',
                              padding: '8px 10px',
                              borderRadius: '6px',
                              fontSize: '12px',
                              color: '#475569',
                            }}
                          >
                            💡 <strong>Lý do:</strong> {rev.reason}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Plagiarism Alert */}
                <div
                  style={{
                    backgroundColor: '#fffbeb',
                    border: '1px solid #fde68a',
                    borderRadius: '8px',
                    padding: '12px 14px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: '13px',
                    color: '#92400e',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <AlertTriangle size={16} color="#d97706" />
                    <span style={{ fontWeight: 600 }}>{paper.plagiarismRate || 12}% trùng lặp được phát hiện</span>
                  </div>
                  <button
                    onClick={() => showToast('Báo cáo phân tích đạo văn chi tiết (Turnitin / AI Detector)')}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#b45309',
                      fontWeight: 600,
                      cursor: 'pointer',
                      fontSize: '12px',
                    }}
                  >
                    Xem chi tiết &gt;
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Footer bar matching Screenshot 3 */}
      <footer
        style={{
          borderTop: '1px solid #e2e8f0',
          backgroundColor: '#ffffff',
          padding: '12px 36px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: '13px',
          marginTop: 'auto',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#2563eb', fontWeight: 700 }}>
          <Sparkles size={16} />
          <span>ConfManage AI</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{ color: '#64748b', fontSize: '12px' }}>Bảo trì viên Hệ thống</span>
          <img
            src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80"
            alt="Admin"
            style={{ width: '28px', height: '28px', borderRadius: '50%', objectFit: 'cover' }}
          />
        </div>
      </footer>
    </div>
  )
}
