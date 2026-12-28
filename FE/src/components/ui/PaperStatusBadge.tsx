import React from 'react'
import type { PaperStatusCode } from '../../api/papersApi'

export const PaperStatusBadge: React.FC<{ status: PaperStatusCode }> = ({ status }) => {
  switch (status) {
    case 1:
      return <span className="badge badge-blue">Mới nộp</span>
    case 2:
      return <span className="badge badge-amber">Đang phản biện</span>
    case 3:
      return <span className="badge badge-purple">Cần chỉnh sửa</span>
    case 4:
      return <span className="badge badge-green">Chấp nhận</span>
    case 5:
      return <span className="badge badge-red">Từ chối</span>
    case 6:
      return <span className="badge badge-gray">Đã rút</span>
    default:
      return <span className="badge badge-gray">Không rõ</span>
  }
}
