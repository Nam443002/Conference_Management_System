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
  barColor = '#2563eb',
  badgeOnTop = true,
  unit = 'bài',
}) => {
  const maxValue = Math.max(...data.map((d) => d.value), 10)

  return (
    <div style={{ width: '100%', height: `${height + 50}px`, display: 'flex', flexDirection: 'column' }}>
      <div
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: '12px',
          paddingBottom: '8px',
          borderBottom: '1px solid #f1f5f9',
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
                    backgroundColor: '#1e293b',
                    color: '#ffffff',
                    fontSize: '11px',
                    fontWeight: '600',
                    padding: '2px 6px',
                    borderRadius: '4px',
                    marginBottom: '8px',
                    whiteSpace: 'nowrap',
                    boxShadow: '0 1px 2px rgba(0,0,0,0.1)',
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
                  borderRadius: '4px 4px 2px 2px',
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
          gap: '12px',
          paddingTop: '8px',
        }}
      >
        {data.map((item, idx) => (
          <div
            key={idx}
            style={{
              flex: 1,
              textAlign: 'center',
              fontSize: '12px',
              color: '#64748b',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {item.label}
          </div>
        ))}
      </div>
    </div>
  )
}
