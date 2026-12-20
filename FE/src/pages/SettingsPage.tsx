import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, Database, Settings, Shield } from 'lucide-react'
import { TopHeader } from '../layouts/TopHeader'
import { getHealth } from '../api/healthApi'
import { axiosClient } from '../api/axiosClient'

export const SettingsPage: React.FC = () => {
  const [apiHealth, setApiHealth] = useState<string>('Đang kiểm tra...')
  const [dbHealth, setDbHealth] = useState<string>('Đang kiểm tra...')

  useEffect(() => {
    let active = true
    const check = async () => {
      try {
        const res = await getHealth()
        if (active) {
          setApiHealth(res.success ? `Hoạt động (${res.data?.service ?? 'API'})` : 'Không sẵn sàng')
        }
      } catch {
        if (active) setApiHealth('Không thể kết nối Backend API')
      }

      try {
        const dbRes = await axiosClient.get<{ success: boolean; data?: { database: string } }>(
          '/health/database',
        )
        if (active) {
          setDbHealth(
            dbRes.data?.success
              ? `Đã kết nối (${dbRes.data.data?.database ?? 'PostgreSQL'})`
              : 'Lỗi kết nối DB',
          )
        }
      } catch {
        if (active) setDbHealth('Không thể kết nối PostgreSQL')
      }
    }
    check()
    return () => {
      active = false
    }
  }, [])

  return (
    <>
      <TopHeader
        title="Cài đặt & Trạng thái Hệ thống"
        subtitle="Kiểm tra kết nối hệ thống và truy cập cấu hình theo từng hội thảo"
        showSearch={false}
      />

      <div className="page-container">
        <div className="charts-grid-2">
          <div className="card space-y-3">
            <div className="card-header">
              <h2 className="card-title">
                <Activity size={18} color="#2563EB" />
                <span>Trạng thái Backend API</span>
              </h2>
            </div>
            <p className="text-sm text-slate-700">{apiHealth}</p>
          </div>

          <div className="card space-y-3">
            <div className="card-header">
              <h2 className="card-title">
                <Database size={18} color="#2563EB" />
                <span>Trạng thái Cơ sở dữ liệu</span>
              </h2>
            </div>
            <p className="text-sm text-slate-700">{dbHealth}</p>
          </div>
        </div>

        <div className="card space-y-3">
          <div className="card-header">
            <h2 className="card-title">
              <Settings size={18} color="#2563EB" />
              <span>Cấu hình Tiêu chí Phản biện &amp; Tài khoản</span>
            </h2>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            Hệ thống hiện lưu cấu hình tiêu chí phản biện theo từng hội thảo cụ thể (trong mục{' '}
            <strong>Hội thảo → Chi tiết → Tiêu chí phản biện</strong>). Cấu hình hệ thống toàn cục chưa có bảng cơ sở dữ liệu riêng nên không thể lưu trực tiếp tại đây.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link to="/conferences" className="btn btn-primary btn-sm">
              Cấu hình tiêu chí theo Hội thảo
            </Link>
            <Link to="/profile" className="btn btn-secondary btn-sm">
              Hồ sơ &amp; Đổi mật khẩu
            </Link>
          </div>
        </div>

        <div className="card space-y-2">
          <div className="card-header">
            <h2 className="card-title">
              <Shield size={18} color="#2563EB" />
              <span>Bảo mật &amp; Phân quyền JWT</span>
            </h2>
          </div>
          <p className="text-sm text-slate-600">
            Xác thực JWT Bearer và quy trình phản biện giấu tên hai chiều (Double-blind) được áp dụng tự động trên tầng API dựa theo vai trò của tài khoản.
          </p>
        </div>
      </div>
    </>
  )
}
