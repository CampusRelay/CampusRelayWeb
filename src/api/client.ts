export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers)
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  try {
    const token = sessionStorage.getItem('campusrelay_session_token')
    if (token && !headers.has('Authorization')) headers.set('Authorization', `Bearer ${token}`)
  } catch { /* 浏览器禁用存储时仍可依赖 HttpOnly Cookie */ }

  let response: Response
  try {
    response = await fetch(path, {
      credentials: 'include',
      ...options,
      headers,
    })
  } catch {
    throw new ApiError('无法连接 CampusRelay 服务，请稍后重试。', 0)
  }

  const text = await response.text()
  let data: unknown = undefined
  if (text) {
    try { data = JSON.parse(text) } catch { /* 保留空数据以显示 HTTP 错误 */ }
  }

  if (!response.ok) {
    let message = `请求失败（HTTP ${response.status}）`
    const detail = (data as { detail?: unknown } | undefined)?.detail
    if (typeof detail === 'string') message = detail
    else if (Array.isArray(detail)) {
      message = detail.map((item) => {
        const entry = item as { msg?: string; loc?: unknown[] }
        return entry.msg || '提交内容不符合要求'
      }).join('；')
    }
    throw new ApiError(message, response.status)
  }

  return data as T
}