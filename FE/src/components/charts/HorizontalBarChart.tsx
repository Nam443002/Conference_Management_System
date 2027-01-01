import React from 'react'

export interface HorizontalBarItem {
  label: string
  value: number
  color?: string
}

interface HorizontalBarChartProps {
  data: HorizontalBarItem[]
  barColor?: string
}

export const HorizontalBarChart: React.FC<HorizontalBarChartProps> = ({
  data,
  barColor = 'var(--primary)',
}) => {
  if (data.length === 0) {
    return <div className="chart-empty-state">Chưa có dữ liệu thống kê</div>
  }

  const maxValue = Math.max(...data.map((d) => d.value), 10)

  return (
    <div className="chart-hbar-list">
      {data.map((item, idx) => {
        const widthPercent = Math.min(100, Math.max(0, (item.value / maxValue) * 100))

        return (
          <div key={idx} className="chart-hbar-row">
            <span className="chart-hbar-label" title={item.label}>
              {item.label}
            </span>

            <div className="chart-hbar-track">
              <div
                className="chart-hbar-fill"
                style={{
                  width: `${widthPercent}%`,
                  backgroundColor: item.color || barColor,
                }}
              />
            </div>

            <span className="chart-hbar-value tabular-nums">{item.value}</span>
          </div>
        )
      })}
    </div>
  )
}
