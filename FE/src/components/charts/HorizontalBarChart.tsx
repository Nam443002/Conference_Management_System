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
  barColor = '#2563eb',
}) => {
  const maxValue = Math.max(...data.map((d) => d.value), 10)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', width: '100%' }}>
      {data.map((item, idx) => {
        const widthPercent = (item.value / maxValue) * 100

        return (
          <div
            key={idx}
            style={{
              display: 'grid',
              gridTemplateColumns: '160px 1fr 36px',
              alignItems: 'center',
              gap: '14px',
              fontSize: '13px',
            }}
          >
            <span style={{ color: '#334155', fontWeight: '500', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {item.label}
            </span>

            <div
              style={{
                width: '100%',
                height: '14px',
                backgroundColor: '#f1f5f9',
                borderRadius: '9999px',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${widthPercent}%`,
                  height: '100%',
                  backgroundColor: item.color || barColor,
                  borderRadius: '9999px',
                  transition: 'width 0.5s ease',
                }}
              />
            </div>

            <span style={{ fontWeight: '600', color: '#0f172a', textAlign: 'right' }}>
              {item.value}
            </span>
          </div>
        )
      })}
    </div>
  )
}
