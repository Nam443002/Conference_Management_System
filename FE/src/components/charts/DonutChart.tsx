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

  // Pure calculation of cumulative offsets
  const calculatedSegments = segments.map((seg, idx) => {
    const offset = segments.slice(0, idx).reduce((sum, s) => sum + s.percentage, 0)
    return {
      ...seg,
      offset,
    }
  })

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '32px', flexWrap: 'wrap' }}>
      <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          {/* Background circle */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#f1f5f9"
            strokeWidth={strokeWidth}
          />

          {/* Slices */}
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
                style={{
                  transform: 'rotate(-90deg)',
                  transformOrigin: '50% 50%',
                  transition: 'stroke-dasharray 0.5s ease',
                }}
              />
            )
          })}
        </svg>

        {/* Center label */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          <span style={{ fontSize: '26px', fontWeight: '700', color: '#0f172a', lineHeight: 1 }}>
            {centerNumber}
          </span>
          <span
            style={{
              fontSize: '11px',
              fontWeight: '600',
              color: '#64748b',
              letterSpacing: '0.5px',
              marginTop: '4px',
              textTransform: 'uppercase',
            }}
          >
            {centerLabel}
          </span>
        </div>
      </div>

      {showLegend && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', flex: 1, minWidth: '180px' }}>
          {segments.map((seg, i) => (
            <div
              key={i}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: '13px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span
                  style={{
                    width: '10px',
                    height: '10px',
                    borderRadius: '2px',
                    backgroundColor: seg.color,
                    flexShrink: 0,
                  }}
                />
                <span style={{ color: '#475569' }}>{seg.name}</span>
              </div>
              <span style={{ fontWeight: '600', color: '#0f172a' }}>{seg.percentage}%</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
