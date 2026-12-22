import React from 'react'

export interface LineDataPoint {
  label: string
  val1: number
  val2: number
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
  color1 = '#3B82F6',
  label2 = 'Bài báo đã phản biện xong',
  color2 = '#10B981',
  height = 200,
}) => {
  if (data.length === 0) {
    return (
      <div className="chart-empty-state" style={{ minHeight: `${height}px` }}>
        Chưa có dữ liệu theo thời gian
      </div>
    )
  }

  const width = 500
  const paddingLeft = 40
  const paddingRight = 20
  const paddingTop = 20
  const paddingBottom = 30

  const chartWidth = width - paddingLeft - paddingRight
  const chartHeight = height - paddingTop - paddingBottom

  const rawMax = Math.max(...data.flatMap((d) => [d.val1, d.val2]), 10)
  const step = Math.max(2, Math.ceil(rawMax / 5))
  const maxY = step * 5
  const yTicks = [0, step, step * 2, step * 3, step * 4, maxY]

  const getX = (index: number) =>
    data.length <= 1
      ? paddingLeft + chartWidth / 2
      : paddingLeft + (index / (data.length - 1)) * chartWidth

  const points1 = data.map((d, i) => ({
    x: getX(i),
    y: paddingTop + chartHeight - (d.val1 / maxY) * chartHeight,
    val: d.val1,
  }))

  const points2 = data.map((d, i) => ({
    x: getX(i),
    y: paddingTop + chartHeight - (d.val2 / maxY) * chartHeight,
    val: d.val2,
  }))

  const path1 = points1.reduce(
    (acc, p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `${acc} L ${p.x} ${p.y}`),
    '',
  )
  const path2 = points2.reduce(
    (acc, p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `${acc} L ${p.x} ${p.y}`),
    '',
  )

  return (
    <div className="chart-line-root">
      <div className="chart-line-legend">
        <div className="chart-line-legend-item">
          <span
            className="chart-line-swatch"
            style={{ backgroundColor: color1 }}
            aria-hidden="true"
          />
          <span>{label1}</span>
        </div>
        <div className="chart-line-legend-item">
          <span
            className="chart-line-swatch"
            style={{ backgroundColor: color2 }}
            aria-hidden="true"
          />
          <span>{label2}</span>
        </div>
      </div>

      <div className="chart-line-canvas-wrap">
        <svg viewBox={`0 0 ${width} ${height}`} className="chart-line-svg">
          {yTicks.map((tick) => {
            const y = paddingTop + chartHeight - (tick / maxY) * chartHeight
            return (
              <g key={tick}>
                <line
                  x1={paddingLeft}
                  y1={y}
                  x2={width - paddingRight}
                  y2={y}
                  className="chart-line-grid"
                  strokeWidth="1"
                />
                <text
                  x={paddingLeft - 8}
                  y={y + 4}
                  className="chart-line-tick tabular-nums"
                  fontSize="10"
                  textAnchor="end"
                >
                  {tick}
                </text>
              </g>
            )
          })}

          <path d={path1} fill="none" stroke={color1} strokeWidth="2.5" strokeLinecap="round" />
          <path d={path2} fill="none" stroke={color2} strokeWidth="2.5" strokeLinecap="round" />

          {points1.map((p, i) => (
            <circle
              key={`p1-${i}`}
              cx={p.x}
              cy={p.y}
              r="3.5"
              className="chart-line-point"
              stroke={color1}
              strokeWidth="2"
            />
          ))}
          {points2.map((p, i) => (
            <circle
              key={`p2-${i}`}
              cx={p.x}
              cy={p.y}
              r="3.5"
              className="chart-line-point"
              stroke={color2}
              strokeWidth="2"
            />
          ))}

          {data.map((d, i) => (
            <text
              key={i}
              x={getX(i)}
              y={height - 8}
              className="chart-line-xlabel"
              fontSize="11"
              textAnchor="middle"
            >
              {d.label}
            </text>
          ))}
        </svg>
      </div>
    </div>
  )
}
