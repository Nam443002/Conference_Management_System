export interface ApiResponse<T> {
  success: boolean
  message: string
  data?: T | null
  errors?: string[] | null
  traceId?: string | null
}

function getHttpStatusVietnameseMessage(status?: number): string | null {
  switch (status) {
    case 400:
      return 'Dữ liệu yêu cầu không hợp lệ. Vui lòng kiểm tra lại thông tin đã nhập.'
    case 401:
      return 'Phiên đăng nhập đã hết hạn.'
    case 403:
      return 'Bạn không có quyền thực hiện thao tác này.'
    case 404:
      return 'Chức năng hiện chưa khả dụng trên máy chủ.'
    case 409:
      return 'Dữ liệu bị xung đột hoặc yêu cầu đã tồn tại.'
    default:
      if (typeof status === 'number' && status >= 500) {
        return 'Hệ thống gặp lỗi khi xử lý yêu cầu.'
      }
      return null
  }
}

export function unwrapApiResponse<T>(payload: ApiResponse<T> | T): T {
  if (
    payload !== null &&
    typeof payload === 'object' &&
    'success' in payload &&
    'data' in payload
  ) {
    const response = payload as ApiResponse<T>
    if (!response.success) {
      throw new Error(response.message || 'Yêu cầu không thành công.')
    }
    if (response.data == null) {
      throw new Error(response.message || 'Máy chủ không trả về dữ liệu.')
    }
    return response.data
  }

  return payload as T
}

export function getApiErrorMessage(error: unknown): string {
  let status: number | undefined

  if (error !== null && typeof error === 'object' && 'response' in error) {
    const response = (error as { response?: unknown }).response
    if (response !== null && typeof response === 'object') {
      if ('status' in response && typeof (response as { status?: unknown }).status === 'number') {
        status = (response as { status: number }).status
      }

      if ('data' in response) {
        const body = (response as { data?: unknown }).data
        if (body !== null && typeof body === 'object') {
          if ('message' in body) {
            const message = (body as { message?: unknown }).message
            if (typeof message === 'string' && message.trim()) {
              return message.trim()
            }
          }

          if ('errors' in body) {
            const errors = (body as { errors?: unknown }).errors
            if (Array.isArray(errors)) {
              const first = errors.find((item) => typeof item === 'string' && item.trim())
              if (typeof first === 'string') return first.trim()
            } else if (errors !== null && typeof errors === 'object') {
              const fieldErrors: { key: string; msg: string }[] = []
              for (const [key, val] of Object.entries(errors as Record<string, unknown>)) {
                if (Array.isArray(val)) {
                  for (const item of val) {
                    if (typeof item === 'string' && item.trim()) {
                      fieldErrors.push({ key, msg: item.trim() })
                    }
                  }
                }
              }

              // Ưu tiên lỗi trường cụ thể hơn thông báo chung "The dto field is required."
              const specificError = fieldErrors.find(
                (entry) =>
                  entry.key.toLowerCase() !== 'dto' &&
                  entry.msg !== 'The dto field is required.',
              )
              if (specificError) {
                const cleanField = specificError.key.replace(/^\$\./, '').trim()
                return cleanField && cleanField !== '$'
                  ? `${cleanField}: ${specificError.msg}`
                  : specificError.msg
              }

              if (fieldErrors.length > 0) {
                return fieldErrors[0].msg
              }
            }
          }

          if ('title' in body) {
            const title = (body as { title?: unknown }).title
            if (typeof title === 'string' && title.trim()) {
              return title.trim()
            }
          }
        }
      }
    }
  }

  const mappedStatusMsg = getHttpStatusVietnameseMessage(status)
  if (mappedStatusMsg) {
    return mappedStatusMsg
  }

  if (error !== null && typeof error === 'object' && 'code' in error) {
    const code = (error as { code?: unknown }).code
    if (code === 'ERR_NETWORK' || code === 'ECONNABORTED') {
      return 'Không thể kết nối đến máy chủ.'
    }
  }

  if (error instanceof Error && error.message) {
    if (
      error.message === 'Network Error' ||
      error.message.startsWith('Request failed with status code')
    ) {
      return 'Không thể kết nối đến máy chủ.'
    }
    return error.message
  }

  return 'Không thể kết nối đến máy chủ.'
}
