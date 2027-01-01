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
              gridTemplateColumns: 'minmax(120px, 165px) 1fr 36px',
              alignItems: 'center',
              gap: '14px',
              fontSize: '13px',
            }}
          >
            <span
              title={item.label}
              style={{
                color: 'var(--text-secondary)',
                fontWeight: 500,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {item.label}
            </span>

            <div
              style={{
                width: '100%',
                height: '10px',
                backgroundColor: 'var(--bg-subtle)',
                borderRadius: '2px',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${widthPercent}%`,
                  height: '100%',
                  backgroundColor: item.color || barColor,
                  borderRadius: '2px',
                  transition: 'width 0.5s ease',
                }}
              />
            </div>

            <span
              className="tabular-nums"
              style={{ fontWeight: 600, color: 'var(--text-main)', textAlign: 'right', fontFamily: 'var(--font-mono)', fontSize: '12px' }}
            >
              {item.value}
            </span>
          </div>
        )
      })}
    </div>
  )
}
