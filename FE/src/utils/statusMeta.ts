import type { ConferenceStatusValue } from '../api/conferencesApi'

export function getConferenceStatusMeta(status: ConferenceStatusValue): {
  label: string
  badgeClass: string
} {
  switch (status) {
    case 1:
      return { label: 'Bản nháp', badgeClass: 'badge-gray' }
    case 2:
      return { label: 'Đang mở nhận bài', badgeClass: 'badge-green' }
    case 3:
      return { label: 'Đã đóng nhận bài', badgeClass: 'badge-amber' }
    case 4:
      return { label: 'Đang phản biện', badgeClass: 'badge-blue' }
    case 5:
      return { label: 'Hoàn tất', badgeClass: 'badge-purple' }
    case 6:
      return { label: 'Lưu trữ', badgeClass: 'badge-gray' }
    default:
      return { label: 'Không xác định', badgeClass: 'badge-gray' }
  }
}
