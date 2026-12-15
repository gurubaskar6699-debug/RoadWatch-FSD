const DEFAULT_API_BASE_URL = 'http://127.0.0.1:8000'

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL
).replace(/\/+$/, '')

export class ApiError extends Error {
  constructor(message, { status = 0, detail = null, isNetworkError = false } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.detail = detail
    this.isNetworkError = isNetworkError
  }
}

export async function apiRequest(path, options = {}) {
  const { timeoutMs = 12000, headers = {}, ...fetchOptions } = options
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  const url = `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`

  try {
    const response = await fetch(url, {
      ...fetchOptions,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
    })

    const contentType = response.headers.get('content-type') || ''
    const payload = contentType.includes('application/json')
      ? await response.json().catch(() => null)
      : await response.text().catch(() => null)

    if (!response.ok) {
      const detail =
        payload && typeof payload === 'object'
          ? payload.detail || payload.message || JSON.stringify(payload)
          : payload || `HTTP ${response.status}`
      throw new ApiError(
        typeof detail === 'string' ? detail : 'Request failed with backend validation error.',
        { status: response.status, detail }
      )
    }

    return payload
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    if (error?.name === 'AbortError') {
      throw new ApiError('Backend request timed out.', {
        status: 0,
        isNetworkError: true,
      })
    }
    throw new ApiError(
      error?.message || 'Unable to reach RoadSOS FastAPI backend.',
      { status: 0, isNetworkError: true }
    )
  } finally {
    clearTimeout(timer)
  }
}

export async function checkBackendHealth() {
  return apiRequest('/api/health', { timeoutMs: 4000 })
}
