import { Link } from 'react-router-dom'

export function LoginPage() {
  return (
    <main>
      <h1>Đăng nhập</h1>

      <p>
        Giao diện đăng nhập sẽ được phát triển trong
        module Authentication.
      </p>

      <Link to="/">
        Quay về trang chủ
      </Link>
    </main>
  )
}
