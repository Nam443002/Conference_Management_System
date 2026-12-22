import React from 'react'

export interface DonutSegment {
  name: string
  percentage: number
  color: string
  count?: number
}

interface DonutChartProps {
  segments: DonutSegment[]
  centerNumber: number | string
  centerLabel: string
  size?: number
  strokeWidth?: number
  showLegend?: boolean
}

export const DonutChart: React.FC<DonutChartProps> = ({
  segments,
  centerNumber,
  centerLabel,
  size = 200,
  strokeWidth = 28,
  showLegend = true,
}) => {
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius

  const calculatedSegments = segments.map((seg, idx) => {
    const offset = segments.slice(0, idx).reduce((sum, s) => sum + s.percentage, 0)
    return {
      ...seg,
      offset,
    }
  })

  return (
    <div className="chart-donut-root">
      <div className="chart-donut-ring" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-label={centerLabel}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            className="chart-donut-track"
            strokeWidth={strokeWidth}
          />

          {calculatedSegments.map((segment, idx) => {
            const strokeDasharray = `${(segment.percentage / 100) * circumference} ${circumference}`
            const strokeDashoffset = -((segment.offset / 100) * circumference)

            return (
              <circle
                key={idx}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={segment.color}
                strokeWidth={strokeWidth}
                strokeDasharray={strokeDasharray}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="butt"
                className="chart-donut-slice"
              />
            )
          })}
        </svg>

        <div className="chart-donut-center">
          <span className="chart-donut-number tabular-nums">{centerNumber}</span>
          <span className="chart-donut-label">{centerLabel}</span>
        </div>
      </div>

      {showLegend && (
        <div className="chart-donut-legend">
          {segments.length === 0 ? (
            <div className="chart-empty-inline">Chưa có phân bổ dữ liệu</div>
          ) : (
            segments.map((seg, i) => (
              <div key={i} className="chart-donut-legend-row">
                <div className="chart-donut-legend-label">
                  <span
                    className="chart-donut-swatch"
                    style={{ backgroundColor: seg.color }}
                    aria-hidden="true"
                  />
                  <span>{seg.name}</span>
                </div>
                <span className="chart-donut-percent tabular-nums">{seg.percentage}%</span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}
