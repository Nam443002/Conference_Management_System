import React from 'react'

export interface LineDataPoint {
  label: string
  val1: number // e.g. Submitted
  val2: number // e.g. Reviewed
}

interface LineChartProps {
  data: LineDataPoint[]
  label1?: string
  color1?: string
  label2?: string
  color2?: string
  height?: number
}

export const LineChart: React.FC<LineChartProps> = ({
  data,
  label1 = 'Bài báo đã nộp',
  color1 = '#2563eb',
  label2 = 'Bài báo đã phản biện xong',
  color2 = '#10b981',
  height = 200,
}) => {
  const width = 500
  const paddingLeft = 40
  const paddingRight = 20
  const paddingTop = 20
  const paddingBottom = 30

  const chartWidth = width - paddingLeft - paddingRight
  const chartHeight = height - paddingTop - paddingBottom

  const maxY = 250

  const points1 = data.map((d, i) => {
    const x = paddingLeft + (i / (data.length - 1)) * chartWidth
    const y = paddingTop + chartHeight - (d.val1 / maxY) * chartHeight
    return { x, y, val: d.val1 }
  })

  const points2 = data.map((d, i) => {
    const x = paddingLeft + (i / (data.length - 1)) * chartWidth
    const y = paddingTop + chartHeight - (d.val2 / maxY) * chartHeight
    return { x, y, val: d.val2 }
  })

  const path1 = points1.reduce(
    (acc, p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `${acc} L ${p.x} ${p.y}`),
    ''
  )
  const path2 = points2.reduce(
    (acc, p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `${acc} L ${p.x} ${p.y}`),
    ''
  )

  const yTicks = [0, 50, 100, 150, 200, 250]

  return (
    <div style={{ width: '100%' }}>
      {/* Legend */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '16px',
          marginBottom: '12px',
          fontSize: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ width: '12px', height: '3px', backgroundColor: color1, borderRadius: '2px' }} />
          <span style={{ color: '#475569' }}>{label1}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ width: '12px', height: '3px', backgroundColor: color2, borderRadius: '2px' }} />
          <span style={{ color: '#475569' }}>{label2}</span>
        </div>
      </div>

      {/* SVG Canvas */}
      <div style={{ width: '100%', overflowX: 'auto' }}>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          style={{ width: '100%', height: 'auto', display: 'block' }}
        >
          {/* Y Axis Gridlines */}
          {yTicks.map((tick) => {
            const y = paddingTop + chartHeight - (tick / maxY) * chartHeight
            return (
              <g key={tick}>
                <line
                  x1={paddingLeft}
                  y1={y}
                  x2={width - paddingRight}
                  y2={y}
                  stroke="#f1f5f9"
                  strokeWidth="1"
                />
                <text
                  x={paddingLeft - 8}
                  y={y + 4}
                  fill="#94a3b8"
                  fontSize="10"
                  textAnchor="end"
                >
                  {tick}
                </text>
              </g>
            )
          })}

          {/* Lines */}
          <path d={path1} fill="none" stroke={color1} strokeWidth="2.5" strokeLinecap="round" />
          <path d={path2} fill="none" stroke={color2} strokeWidth="2.5" strokeLinecap="round" />

          {/* Dots */}
          {points1.map((p, i) => (
            <circle key={`p1-${i}`} cx={p.x} cy={p.y} r="3.5" fill="#ffffff" stroke={color1} strokeWidth="2" />
          ))}
          {points2.map((p, i) => (
            <circle key={`p2-${i}`} cx={p.x} cy={p.y} r="3.5" fill="#ffffff" stroke={color2} strokeWidth="2" />
          ))}

          {/* X Labels */}
          {data.map((d, i) => {
            const x = paddingLeft + (i / (data.length - 1)) * chartWidth
            return (
              <text
                key={i}
                x={x}
                y={height - 8}
                fill="#64748b"
                fontSize="11"
                textAnchor="middle"
              >
                {d.label}
              </text>
            )
          })}
        </svg>
      </div>
    </div>
  )
}
