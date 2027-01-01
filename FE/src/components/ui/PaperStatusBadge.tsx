import React from 'react'
import type { PaperStatusCode } from '../../api/papersApi'

export const PaperStatusBadge: React.FC<{ status: PaperStatusCode }> = ({ status }) => {
  switch (status) {
    case 1:
      return (
        <span className="badge badge-blue">
          <span className="badge-dot" aria-hidden="true" />
          Mới nộp
        </span>
      )
    case 2:
      return (
        <span className="badge badge-amber">
          <span className="badge-dot" aria-hidden="true" />
          Đang phản biện
        </span>
      )
    case 3:
      return (
        <span className="badge badge-purple">
          <span className="badge-dot" aria-hidden="true" />
          Cần chỉnh sửa
        </span>
      )
    case 4:
      return (
        <span className="badge badge-green">
          <span className="badge-dot" aria-hidden="true" />
          Chấp nhận
        </span>
      )
    case 5:
      return (
        <span className="badge badge-red">
          <span className="badge-dot" aria-hidden="true" />
          Từ chối
        </span>
      )
    case 6:
      return (
        <span className="badge badge-gray">
          <span className="badge-dot" aria-hidden="true" />
          Đã rút
        </span>
      )
    default:
      return (
        <span className="badge badge-gray">
          <span className="badge-dot" aria-hidden="true" />
          Không rõ
        </span>
      )
  }
}
