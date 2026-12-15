const DEFAULT_API_BASE_URL = 'http://127.0.0.1:8000'

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL
).replace(/\/+$/, '')

export const FRIENDLY_OFFLINE_MESSAGE =
  'Backend unavailable. RoadSOS is operating in local demo mode.'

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

    if (response.status === 204) {
      return null
    }

    const contentType = response.headers.get('content-type') || ''
    let payload = null
    if (contentType.includes('application/json')) {
      try {
        payload = await response.json()
      } catch (parseError) {
        if (response.ok) {
          console.error('[RoadSOS API JSON Parse Error]', { url, status: response.status, parseError })
          throw new ApiError('Invalid JSON response received from RoadSOS backend.', {
            status: response.status,
            detail: parseError?.message || null,
          })
        }
      }
    } else {
      payload = await response.text().catch(() => null)
    }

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
      console.error('[RoadSOS API Timeout]', { url, timeoutMs, error })
      throw new ApiError(FRIENDLY_OFFLINE_MESSAGE, {
        status: 0,
        detail: 'Backend request timed out.',
        isNetworkError: true,
      })
    }
    console.error('[RoadSOS API Network Error]', { url, error })
    throw new ApiError(FRIENDLY_OFFLINE_MESSAGE, {
      status: 0,
      detail: error?.message || null,
      isNetworkError: true,
    })
  } finally {
    clearTimeout(timer)
  }
}

export async function checkBackendHealth() {
  return apiRequest('/api/health', { timeoutMs: 4000 })
}
