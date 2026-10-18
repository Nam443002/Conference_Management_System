import { Link } from 'react-router-dom'

export function HomePage() {
  return (
    <main>
      <h1>ConferenceAI</h1>

      <p>
        Hệ thống quản lý và hỗ trợ phản biện bài báo
        hội thảo khoa học.
      </p>

      <Link to="/login">
        Đi đến trang đăng nhập
      </Link>
    </main>
  )
}
