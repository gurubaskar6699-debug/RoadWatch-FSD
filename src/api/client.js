const DEFAULT_API_BASE_URL = 'http://127.0.0.1:8000'

export const API_BASE_URL = (
  import.meta.env?.VITE_API_BASE_URL || DEFAULT_API_BASE_URL
).replace(/\/+$/, '')

export const FRIENDLY_OFFLINE_MESSAGE =
  'Backend unavailable. RoadSOS is operating in local demo mode.'

let accessTokenProvider = () => null
let unauthorizedHandler = null

export function configureApiAuth({ getToken, onUnauthorized } = {}) {
  accessTokenProvider = typeof getToken === 'function' ? getToken : () => null
  unauthorizedHandler = typeof onUnauthorized === 'function' ? onUnauthorized : null
}

export function isInactiveAccountDetail(detail) {
  return typeof detail === 'string' && detail.toLowerCase().includes('inactive')
}

export class ApiError extends Error {
  constructor(
    message,
    { status = 0, detail = null, isNetworkError = false, retryAfter = null } = {}
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.detail = detail
    this.isNetworkError = isNetworkError
    this.retryAfter = retryAfter
  }
}

export async function apiRequest(path, options = {}) {
  const {
    timeoutMs = 12000,
    headers = {},
    skipAuth = false,
    skipUnauthorizedHandler = false,
    ...fetchOptions
  } = options
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  const url = `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`
  const requestHeaders = {
    'Content-Type': 'application/json',
    ...headers,
  }

  if (!skipAuth && !requestHeaders.Authorization && !requestHeaders.authorization) {
    const token = accessTokenProvider()
    if (typeof token === 'string' && token.trim()) {
      requestHeaders.Authorization = `Bearer ${token.trim()}`
    }
  }

  try {
    const response = await fetch(url, {
      ...fetchOptions,
      signal: controller.signal,
      headers: requestHeaders,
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
          console.error('[RoadSOS API JSON Parse Error]', { url, status: response.status })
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
      const retryAfterRaw = response.headers?.get?.('Retry-After')
      const retryAfter = retryAfterRaw ? Number.parseInt(retryAfterRaw, 10) || null : null

      if (
        !skipUnauthorizedHandler &&
        unauthorizedHandler &&
        (response.status === 401 || (response.status === 403 && isInactiveAccountDetail(detail)))
      ) {
        try {
          unauthorizedHandler({ status: response.status, detail, path })
        } catch {
          // Never mask original API error if handler throws
        }
      }

      throw new ApiError(
        typeof detail === 'string' ? detail : 'Request failed with backend validation error.',
        { status: response.status, detail, isNetworkError: false, retryAfter }
      )
    }

    return payload
  } catch (error) {
    if (error instanceof ApiError) {
      throw error
    }
    if (error?.name === 'AbortError') {
      console.error('[RoadSOS API Timeout]', { url, timeoutMs })
      throw new ApiError(FRIENDLY_OFFLINE_MESSAGE, {
        status: 0,
        detail: 'Backend request timed out.',
        isNetworkError: true,
      })
    }
    console.error('[RoadSOS API Network Error]', { url })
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
  return apiRequest('/api/health', { timeoutMs: 4000, skipAuth: true })
}
