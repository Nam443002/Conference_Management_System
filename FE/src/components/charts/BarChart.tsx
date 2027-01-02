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
  const maxValue = Math.max(...data.map((d) => d.value), 10)

  return (
    <div style={{ width: '100%', height: `${height + 68}px`, display: 'flex', flexDirection: 'column' }}>
      <div
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: '12px',
          paddingBottom: '8px',
          borderBottom: '1px solid var(--border-light)',
        }}
      >
        {data.map((item, idx) => {
          const heightPercent = Math.max((item.value / maxValue) * 100, 8)
          return (
            <div
              key={idx}
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                height: '100%',
                justifyContent: 'flex-end',
              }}
            >
              {/* Badge on top */}
              {badgeOnTop && (
                <div
                  style={{
                    backgroundColor: 'var(--text-main)',
                    color: 'var(--bg-surface)',
                    fontSize: '11px',
                    fontFamily: 'var(--font-mono)',
                    fontWeight: '600',
                    padding: '2px 6px',
                    borderRadius: '2px',
                    marginBottom: '8px',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {item.displayValue || `${item.value} ${unit}`}
                </div>
              )}

              {/* Bar */}
              <div
                style={{
                  width: '65%',
                  maxWidth: '36px',
                  minWidth: '20px',
                  height: `${heightPercent}%`,
                  backgroundColor: item.color || barColor,
                  borderRadius: '2px 2px 0 0',
                  transition: 'height 0.4s ease, background-color 0.2s',
                  cursor: 'pointer',
                }}
                title={`${item.label}: ${item.value}`}
              />
            </div>
          )
        })}
      </div>

      {/* X Labels */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          gap: '10px',
          paddingTop: '8px',
          minHeight: '38px',
        }}
      >
        {data.map((item, idx) => (
          <div
            key={idx}
            title={item.label}
            style={{
              flex: 1,
              textAlign: 'center',
              fontSize: '11.5px',
              lineHeight: 1.25,
              color: 'var(--text-secondary)',
              whiteSpace: 'normal',
              wordBreak: 'break-word',
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {item.label}
          </div>
        ))}
      </div>
    </div>
  )
}
