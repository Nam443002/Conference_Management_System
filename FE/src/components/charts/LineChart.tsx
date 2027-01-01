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
  color1 = 'var(--primary)',
  label2 = 'Bài báo đã phản biện xong',
  color2 = 'var(--ai-accent)',
  height = 200,
}) => {
  const width = 500
  const paddingLeft = 40
  const paddingRight = 20
  const paddingTop = 20
  const paddingBottom = 30

  const chartWidth = width - paddingLeft - paddingRight
  const chartHeight = height - paddingTop - paddingBottom

  const rawMax = Math.max(...data.flatMap((d) => [d.val1, d.val2]), 1)
  const step =
    rawMax <= 10
      ? 2
      : rawMax <= 25
        ? 5
        : rawMax <= 50
          ? 10
          : rawMax <= 100
            ? 20
            : Math.ceil(rawMax / 5 / 10) * 10
  const maxY = Math.max(step * 5, 10)
  const denom = Math.max(data.length - 1, 1)

  const points1 = data.map((d, i) => {
    const x = paddingLeft + (i / denom) * chartWidth
    const y = paddingTop + chartHeight - (d.val1 / maxY) * chartHeight
    return { x, y, val: d.val1 }
  })

  const points2 = data.map((d, i) => {
    const x = paddingLeft + (i / denom) * chartWidth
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

  const yTicks = [0, 1, 2, 3, 4, 5].map((n) => n * step)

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
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ width: '12px', height: '3px', backgroundColor: color1, borderRadius: '1px' }} />
          <span style={{ color: 'var(--text-secondary)' }}>{label1}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ width: '12px', height: '3px', backgroundColor: color2, borderRadius: '1px' }} />
          <span style={{ color: 'var(--text-secondary)' }}>{label2}</span>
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
                  stroke="var(--border-light)"
                  strokeWidth="1"
                />
                <text
                  x={paddingLeft - 8}
                  y={y + 4}
                  fill="var(--text-muted)"
                  fontSize="10"
                  fontFamily="var(--font-mono)"
                  textAnchor="end"
                >
                  {tick}
                </text>
              </g>
            )
          })}

          {/* Lines */}
          <path d={path1} fill="none" stroke={color1} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d={path2} fill="none" stroke={color2} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

          {/* Dots */}
          {points1.map((p, i) => (
            <circle key={`p1-${i}`} cx={p.x} cy={p.y} r="3.5" fill="var(--bg-surface)" stroke={color1} strokeWidth="2" />
          ))}
          {points2.map((p, i) => (
            <circle key={`p2-${i}`} cx={p.x} cy={p.y} r="3.5" fill="var(--bg-surface)" stroke={color2} strokeWidth="2" />
          ))}

          {/* X Labels */}
          {data.map((d, i) => {
            const x = paddingLeft + (i / denom) * chartWidth
            return (
              <text
                key={i}
                x={x}
                y={height - 8}
                fill="var(--text-muted)"
                fontSize="11"
                fontFamily="var(--font-mono)"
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
