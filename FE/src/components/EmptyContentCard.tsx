import React from 'react'

interface EmptyContentCardProps {
  title?: string
  subtitle?: string
}

export const EmptyContentCard: React.FC<EmptyContentCardProps> = ({
  title = 'Khu vực nội dung',
  subtitle = 'Nội dung của mục được chọn sẽ hiển thị tại đây.',
}) => {
  return (
    <div className="empty-content-card">
      <div className="empty-content-inner">
        <div className="empty-content-icon-wrap" aria-hidden="true">
          <svg
            width="36"
            height="36"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="empty-icon-svg"
          >
            <rect x="3" y="3" width="18" height="18" rx="3" className="ui-empty-icon-frame" />
            <path d="M3 9h18" className="ui-empty-icon-line" />
            <path d="M9 21V9" className="ui-empty-icon-divider" />
          </svg>
        </div>
        <h3 className="empty-content-title">{title}</h3>
        <p className="empty-content-subtitle">{subtitle}</p>
      </div>
    </div>
  )
}
