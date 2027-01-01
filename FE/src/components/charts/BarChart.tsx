import React from 'react'

export interface BarItem {
  label: string
  value: number
  displayValue?: string
  color?: string
}

interface BarChartProps {
  data: BarItem[]
  height?: number
  barColor?: string
  badgeOnTop?: boolean
  unit?: string
}

export const BarChart: React.FC<BarChartProps> = ({
  data,
  height = 200,
  barColor = 'var(--primary)',
  badgeOnTop = true,
  unit = 'bài',
}) => {
  if (data.length === 0) {
    return (
      <div className="chart-empty-state" style={{ minHeight: `${height}px` }}>
        Chưa có dữ liệu biểu đồ
      </div>
    )
  }

  const maxValue = Math.max(...data.map((d) => d.value), 10)

  return (
    <div className="chart-bar-root" style={{ height: `${height + 50}px` }}>
      <div className="chart-bar-plot">
        {data.map((item, idx) => {
          const heightPercent = Math.max((item.value / maxValue) * 100, 8)
          return (
            <div key={idx} className="chart-bar-column">
              {badgeOnTop && (
                <div className="chart-bar-badge tabular-nums">
                  {item.displayValue || `${item.value} ${unit}`.trim()}
                </div>
              )}

              <div
                className="chart-bar-fill"
                style={{
                  height: `${heightPercent}%`,
                  backgroundColor: item.color || barColor,
                }}
                title={`${item.label}: ${item.value}`}
              />
            </div>
          )
        })}
      </div>

      <div className="chart-bar-labels">
        {data.map((item, idx) => (
          <div key={idx} className="chart-bar-x-label" title={item.label}>
            {item.label}
          </div>
        ))}
      </div>
    </div>
  )
}
