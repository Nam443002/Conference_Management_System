import React from 'react'

interface SkeletonBlockProps {
  width?: string
  height?: string
  radius?: string
  className?: string
}

export const SkeletonBlock: React.FC<SkeletonBlockProps> = ({
  width = '100%',
  height = '16px',
  radius = '8px',
  className = '',
}) => (
  <span
    className={`ui-skeleton ${className}`.trim()}
    style={{ width, height, borderRadius: radius }}
    aria-hidden="true"
  />
)

export const DashboardSkeleton: React.FC = () => (
  <div className="page-container" role="status" aria-busy="true" aria-label="Đang tải dữ liệu bảng điều khiển">
    <div className="stat-grid-4">
      {Array.from({ length: 4 }).map((_, idx) => (
        <div key={idx} className="card ui-skeleton-kpi">
          <SkeletonBlock width="55%" height="13px" />
          <SkeletonBlock width="40%" height="28px" />
          <SkeletonBlock width="70%" height="12px" />
        </div>
      ))}
    </div>
    <div className="charts-grid-2">
      {Array.from({ length: 2 }).map((_, idx) => (
        <div key={idx} className="card ui-skeleton-card">
          <SkeletonBlock width="45%" height="16px" />
          <SkeletonBlock width="100%" height="180px" radius="12px" />
        </div>
      ))}
    </div>
  </div>
)

export const TableSkeleton: React.FC<{ rows?: number; columns?: number }> = ({
  rows = 5,
  columns = 5,
}) => (
  <div className="ui-skeleton-table" role="status" aria-busy="true" aria-label="Đang tải danh sách dữ liệu">
    {Array.from({ length: rows }).map((_, rowIdx) => (
      <div
        key={rowIdx}
        className="ui-skeleton-table-row"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: columns }).map((__, colIdx) => (
          <SkeletonBlock key={colIdx} width={colIdx === 0 ? '85%' : '70%'} height="14px" />
        ))}
      </div>
    ))}
  </div>
)

export const DetailSkeleton: React.FC = () => (
  <div className="page-container" role="status" aria-busy="true" aria-label="Đang tải chi tiết">
    <div className="card ui-skeleton-card">
      <SkeletonBlock width="30%" height="14px" />
      <SkeletonBlock width="75%" height="24px" />
      <SkeletonBlock width="55%" height="14px" />
    </div>
    <div className="paper-detail-grid">
      <div className="card ui-skeleton-card">
        <SkeletonBlock width="40%" height="16px" />
        <SkeletonBlock width="100%" height="120px" />
      </div>
      <div className="card ui-skeleton-card">
        <SkeletonBlock width="50%" height="16px" />
        <SkeletonBlock width="100%" height="120px" />
      </div>
    </div>
  </div>
)
