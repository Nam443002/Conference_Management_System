import { Link } from 'react-router-dom'
import { ArrowRight, FileCheck2, ShieldCheck, Sparkles } from 'lucide-react'
import { BrandLogo } from '../components/BrandLogo'

export function HomePage() {
  return (
    <div className="home-shell">
      <header className="home-topbar">
        <Link to="/" className="home-brand">
          <span className="brand-logo-mark" aria-hidden="true">
            <BrandLogo size={22} />
          </span>
          <span className="brand-text-box">
            <span className="brand-name">ConferenceAI</span>
            <span className="brand-subtitle">Academic Platform</span>
          </span>
        </Link>

        <div className="flex items-center gap-2">
          <Link to="/login" className="btn btn-secondary btn-sm">
            Đăng nhập
          </Link>
          <Link to="/register" className="btn btn-primary btn-sm">
            Đăng ký tài khoản
          </Link>
        </div>
      </header>

      <main className="home-main">
        <section className="home-hero">
          <span className="home-eyebrow">
            <Sparkles size={14} aria-hidden="true" />
            <span>Nền tảng Quản lý Hội thảo Khoa học &amp; Phản biện</span>
          </span>
          <h1 className="home-title">
            Điều phối quy trình nộp bài, phản biện ẩn danh và phân tích tài liệu khoa học
          </h1>
          <p className="home-subtitle">
            ConferenceAI hỗ trợ Ban tổ chức, Tác giả và Phản biện viên làm việc tập trung trên một
            hệ thống thống nhất: quản lý hội thảo theo mốc thời hạn, bảo mật phản biện hai chiều
            (Double-blind) và tóm tắt bản thảo PDF bằng mô hình AI cục bộ.
          </p>
          <div className="home-cta-row">
            <Link to="/login" className="btn btn-primary">
              <span>Vào hệ thống</span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link to="/register" className="btn btn-secondary">
              <span>Đăng ký tài khoản Tác giả</span>
            </Link>
          </div>
        </section>

        <section className="home-features-grid" aria-label="Tính năng cốt lõi">
          <article className="card home-feature-card">
            <div className="home-feature-icon" aria-hidden="true">
              <FileCheck2 size={20} />
            </div>
            <h2 className="home-feature-title">Quản lý bài báo &amp; phiên bản</h2>
            <p className="home-feature-desc">
              Nộp bản thảo PDF, theo dõi lịch sử phiên bản, kiểm tra trạng thái xét duyệt và công bố
              quyết định học thuật rõ ràng.
            </p>
          </article>

          <article className="card home-feature-card">
            <div className="home-feature-icon" aria-hidden="true">
              <ShieldCheck size={20} />
            </div>
            <h2 className="home-feature-title">Phản biện kín Double-blind</h2>
            <p className="home-feature-desc">
              Ẩn thông tin tác giả đối với phản biện viên, ẩn danh tính người chấm và ghi chú nội bộ
              khi công bố kết quả cho tác giả.
            </p>
          </article>

          <article className="card home-feature-card">
            <div className="home-feature-icon" aria-hidden="true">
              <Sparkles size={20} />
            </div>
            <h2 className="home-feature-title">Hỗ trợ phân tích PDF bằng AI</h2>
            <p className="home-feature-desc">
              Trích xuất văn bản PDF và tóm tắt tự động bằng Ollama cục bộ, vận hành độc lập ở hàng
              đợi nền để không gián đoạn quy trình thủ công.
            </p>
          </article>
        </section>
      </main>
    </div>
  )
}
