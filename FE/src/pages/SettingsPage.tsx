import React, { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, Database, RefreshCw, Settings, Shield } from 'lucide-react'
import { TopHeader } from '../layouts/TopHeader'
import { getHealth } from '../api/healthApi'
import { axiosClient } from '../api/axiosClient'

export const SettingsPage: React.FC = () => {
  const [apiHealth, setApiHealth] = useState<string>('Đang kiểm tra...')
  const [dbHealth, setDbHealth] = useState<string>('Đang kiểm tra...')
  const [checking, setChecking] = useState(false)

  const checkConnections = useCallback(async () => {
    setChecking(true)
    setApiHealth('Đang kiểm tra...')
    setDbHealth('Đang kiểm tra...')

    const [apiRes, dbRes] = await Promise.allSettled([
      getHealth(),
      axiosClient.get<{ success: boolean; data?: { database: string } }>('/health/database'),
    ])

    if (apiRes.status === 'fulfilled') {
      setApiHealth(
        apiRes.value.success
          ? `Hoạt động ổn định (${apiRes.value.data?.service ?? 'Core API'})`
          : 'Dịch vụ không sẵn sàng',
      )
    } else {
      setApiHealth('Không thể kết nối Backend API')
    }

    if (dbRes.status === 'fulfilled') {
      setDbHealth(
        dbRes.value.data?.success
          ? `Đã kết nối (${dbRes.value.data.data?.database ?? 'PostgreSQL'})`
          : 'Lỗi kết nối cơ sở dữ liệu',
      )
    } else {
      setDbHealth('Không thể kết nối PostgreSQL')
    }

    setChecking(false)
  }, [])

  useEffect(() => {
    let active = true
    void Promise.resolve().then(() => {
      if (active) void checkConnections()
    })
    return () => {
      active = false
    }
  }, [checkConnections])

  return (
    <>
      <TopHeader
        title="Cài đặt Hệ thống"
        subtitle="Giám sát trạng thái vận hành, quản trị cấu hình nghiệp vụ và chính sách bảo mật"
        showSearch={false}
      />

      <div className="page-container">
        <div className="view-header-bar">
          <div>
            <h1 className="view-title-main">Giám sát &amp; Cấu hình Hệ thống</h1>
            <p className="view-sub-text">
              Theo dõi tình trạng kết nối dịch vụ lõi và truy cập nhanh các phân hệ quản trị
            </p>
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={checking}
            onClick={() => void checkConnections()}
          >
            <RefreshCw size={15} className={checking ? 'spin' : undefined} />
            <span>{checking ? 'Đang kiểm tra...' : 'Kiểm tra lại kết nối'}</span>
          </button>
        </div>

        <div className="charts-grid-2">
          <div className="card space-y-3">
            <div className="card-header">
              <h2 className="card-title">
                <Activity size={18} className="icon-primary" aria-hidden="true" />
                <span>Trạng thái Backend API</span>
              </h2>
            </div>
            <p className="text-sm text-slate-700">{apiHealth}</p>
          </div>

          <div className="card space-y-3">
            <div className="card-header">
              <h2 className="card-title">
                <Database size={18} className="icon-primary" aria-hidden="true" />
                <span>Trạng thái Cơ sở dữ liệu</span>
              </h2>
            </div>
            <p className="text-sm text-slate-700">{dbHealth}</p>
          </div>
        </div>

        <div className="card space-y-3">
          <div className="card-header">
            <h2 className="card-title">
              <Settings size={18} className="icon-primary" aria-hidden="true" />
              <span>Quản trị cấu hình nghiệp vụ</span>
            </h2>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            Các tham số học thuật (tiêu chí phản biện, chủ đề, mốc thời hạn) được quản lý độc lập theo từng hội thảo.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link to="/conferences" className="btn btn-primary btn-sm">
              Quản lý Hội thảo
            </Link>
            <Link to="/users" className="btn btn-secondary btn-sm">
              Quản lý Tài khoản
            </Link>
            <Link to="/audit-logs" className="btn btn-secondary btn-sm">
              Nhật ký hệ thống
            </Link>
          </div>
        </div>

        <div className="card space-y-2">
          <div className="card-header">
            <h2 className="card-title">
              <Shield size={18} className="icon-primary" aria-hidden="true" />
              <span>Chính sách Bảo mật &amp; Phản biện</span>
            </h2>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            Hệ thống áp dụng xác thực phiên đăng nhập theo vai trò, bắt buộc chính sách mật khẩu mạnh và quy trình phản biện ẩn danh hai chiều (Double-blind) để bảo vệ tính khách quan và bảo mật dữ liệu nghiên cứu.
          </p>
        </div>
      </div>
    </>
  )
}
