import React from 'react'

interface EmptyContentCardProps {
  title?: string
  subtitle?: string
}

export const EmptyContentCard: React.FC<EmptyContentCardProps> = ({
  title = 'Khu vực nội dung',
  subtitle = 'Nội dung của màn sẽ được hiển thị ở đây',
}) => {
  return (
    <div className="empty-content-card">
      <div className="empty-content-inner">
        <div className="empty-content-icon-wrap" aria-hidden="true">
          {/* Custom SVG silhouette matching the icon in the user's design image */}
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
            <rect x="3" y="3" width="18" height="18" rx="3" stroke="#94A3B8" />
            <path d="M3 9h18" stroke="#CBD5E1" />
            <path d="M9 21V9" stroke="#E2E8F0" />
          </svg>
        </div>
        <h3 className="empty-content-title">{title}</h3>
        <p className="empty-content-subtitle">{subtitle}</p>
      </div>
    </div>
  )
}
