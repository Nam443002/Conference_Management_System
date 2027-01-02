export interface DeadlineDisplayStatus {
  formattedDate: string
  isPassed: boolean
  summaryText: string
}

export function getDeadlineDisplayStatus(
  isoDate?: string | null,
  nowMs: number = Date.now(),
): DeadlineDisplayStatus | null {
  if (!isoDate) return null

  const targetMs = Date.parse(isoDate)
  if (Number.isNaN(targetMs)) return null

  const formattedDate = new Date(targetMs).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

  const diffMs = targetMs - nowMs
  if (diffMs < 0) {
    return {
      formattedDate,
      isPassed: true,
      summaryText: `Đã quá hạn (${formattedDate})`,
    }
  }

  const totalHours = Math.floor(diffMs / 3_600_000)
  const days = Math.floor(totalHours / 24)
  const hours = totalHours % 24

  const remainingText =
    days >= 1
      ? `Còn ${days} ngày`
      : totalHours >= 1
        ? `Còn ${hours} giờ`
        : 'Còn dưới 1 giờ'

  return {
    formattedDate,
    isPassed: false,
    summaryText: `${remainingText} (${formattedDate})`,
  }
}
