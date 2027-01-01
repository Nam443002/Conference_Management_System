import React, { useState } from 'react'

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
  strokeWidth = 24,
  showLegend = true,
}) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius

  const calculatedSegments = segments.map((seg, idx) => {
    const offset = segments.slice(0, idx).reduce((sum, s) => sum + s.percentage, 0)
    return {
      ...seg,
      offset,
    }
  })

  const activeSegment = hoveredIndex !== null ? segments[hoveredIndex] : null

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '28px', flexWrap: 'wrap' }}>
      <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          {/* Background circle */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--bg-subtle)"
            strokeWidth={strokeWidth}
          />

          {/* Slices */}
          {calculatedSegments.map((segment, idx) => {
            const rawLen = (segment.percentage / 100) * circumference
            const dashLen = segments.length > 1 ? Math.max(0, rawLen - 4) : rawLen
            const strokeDasharray = `${dashLen} ${circumference}`
            const strokeDashoffset = -((segment.offset / 100) * circumference)
            const isHovered = hoveredIndex === idx
            const isDimmed = hoveredIndex !== null && !isHovered

            return (
              <circle
                key={idx}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={segment.color}
                strokeWidth={isHovered ? strokeWidth + 4 : strokeWidth}
                strokeDasharray={strokeDasharray}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="butt"
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
                style={{
                  transform: 'rotate(-90deg)',
                  transformOrigin: '50% 50%',
                  cursor: 'pointer',
                  opacity: isDimmed ? 0.38 : 1,
                  transition: 'stroke-dasharray 0.45s ease, stroke-width 0.16s ease, opacity 0.16s ease',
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
            padding: '0 18px',
            textAlign: 'center',
          }}
        >
          <span
            className="tabular-nums"
            style={{
              fontSize: '26px',
              fontWeight: 800,
              color: 'var(--text-main)',
              lineHeight: 1.05,
              fontFamily: 'var(--font-heading)',
            }}
          >
            {activeSegment ? `${activeSegment.percentage}%` : centerNumber}
          </span>
          <span
            style={{
              fontSize: '11px',
              fontWeight: 600,
              color: 'var(--text-muted)',
              letterSpacing: '0.4px',
              marginTop: '4px',
              textTransform: 'uppercase',
            }}
          >
            {activeSegment ? activeSegment.name : centerLabel}
          </span>
        </div>
      </div>

      {showLegend && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: 1, minWidth: '180px' }}>
          {segments.map((seg, i) => {
            const isHovered = hoveredIndex === i
            return (
              <div
                key={i}
                onMouseEnter={() => setHoveredIndex(i)}
                onMouseLeave={() => setHoveredIndex(null)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  fontSize: '13px',
                  padding: '6px 10px',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  backgroundColor: isHovered ? 'var(--bg-subtle)' : 'transparent',
                  transition: 'background-color 0.14s ease',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                  <span
                    style={{
                      width: '9px',
                      height: '9px',
                      borderRadius: '9999px',
                      backgroundColor: seg.color,
                      flexShrink: 0,
                    }}
                  />
                  <span style={{ color: 'var(--text-secondary)', fontWeight: isHovered ? 600 : 500 }}>
                    {seg.name}
                  </span>
                </div>
                <span className="tabular-nums" style={{ fontWeight: 700, color: 'var(--text-main)' }}>
                  {seg.percentage}%
                </span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
