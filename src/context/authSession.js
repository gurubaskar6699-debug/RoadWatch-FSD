import { isInactiveAccountDetail } from '../api/client.js'

export const OPERATOR_TOKEN_STORAGE_KEY = 'roadsos_operator_token'

export function isPlausibleJwtToken(value) {
  if (typeof value !== 'string') return false
  const trimmed = value.trim()
  if (!trimmed || trimmed.length > 4096) return false
  const parts = trimmed.split('.')
  return parts.length === 3 && parts.every((segment) => segment.length > 0 && !/\s/.test(segment))
}

export function getDefaultSessionStorage() {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage
    }
  } catch {
    // Ignore storage access errors in restricted browser contexts
  }
  return null
}

export function readStoredOperatorToken(storage = getDefaultSessionStorage()) {
  if (!storage) return null
  try {
    const raw = storage.getItem(OPERATOR_TOKEN_STORAGE_KEY)
    if (!raw) return null
    if (!isPlausibleJwtToken(raw)) {
      storage.removeItem(OPERATOR_TOKEN_STORAGE_KEY)
      return null
    }
    return raw.trim()
  } catch {
    return null
  }
}

export function writeStoredOperatorToken(token, storage = getDefaultSessionStorage()) {
  if (!storage) return
  try {
    if (isPlausibleJwtToken(token)) {
      storage.setItem(OPERATOR_TOKEN_STORAGE_KEY, token.trim())
    } else {
      storage.removeItem(OPERATOR_TOKEN_STORAGE_KEY)
    }
  } catch {
    // Ignore storage quota/security errors
  }
}

export function clearStoredOperatorToken(storage = getDefaultSessionStorage()) {
  if (!storage) return
  try {
    storage.removeItem(OPERATOR_TOKEN_STORAGE_KEY)
  } catch {
    // Ignore storage access errors
  }
}

export function isValidOperatorProfile(profile) {
  return Boolean(
    profile &&
      typeof profile === 'object' &&
      typeof profile.id === 'string' &&
      typeof profile.username === 'string' &&
      (profile.role === 'operator' || profile.role === 'admin')
  )
}

export function classifyAuthError(error) {
  const status = error?.status || 0
  const detail = error?.detail ?? error?.message ?? null
  const isNetworkError = Boolean(error?.isNetworkError)

  if (isNetworkError) {
    return {
      kind: 'network',
      shouldClearSession: false,
      message: error?.message || 'Unable to reach RoadSOS authentication server.',
    }
  }
  if (status === 401) {
    return {
      kind: 'unauthorized',
      shouldClearSession: true,
      message: typeof detail === 'string' ? detail : 'Operator session is invalid or expired.',
    }
  }
  if (status === 403 && isInactiveAccountDetail(detail)) {
    return {
      kind: 'inactive',
      shouldClearSession: true,
      message: typeof detail === 'string' ? detail : 'Operator account is inactive.',
    }
  }
  if (status === 403) {
    return {
      kind: 'forbidden_role',
      shouldClearSession: false,
      message: typeof detail === 'string' ? detail : 'Insufficient permissions for this action.',
    }
  }
  if (status === 429) {
    return {
      kind: 'rate_limited',
      shouldClearSession: false,
      message: typeof detail === 'string' ? detail : 'Too many failed login attempts. Please try again later.',
    }
  }
  return {
    kind: 'other',
    shouldClearSession: false,
    message: typeof detail === 'string' ? detail : 'Authentication request failed.',
  }
}

/**
 * Deduplicates concurrent session restoration calls (e.g. React StrictMode double-mount).
 */
export function createSessionRestoreDeduper() {
  let inFlightToken = null
  let inFlightPromise = null

  return {
    run(token, restoreFn) {
      if (inFlightPromise && inFlightToken === token) {
        return inFlightPromise
      }
      inFlightToken = token
      inFlightPromise = Promise.resolve()
        .then(() => restoreFn(token))
        .finally(() => {
          if (inFlightToken === token) {
            inFlightToken = null
            inFlightPromise = null
          }
        })
      return inFlightPromise
    },
    reset() {
      inFlightToken = null
      inFlightPromise = null
    },
  }
}

export function getRoadSosPermissions({ isAuthenticated, isAdmin, operator } = {}) {
  const authed = Boolean(isAuthenticated && operator)
  const admin = Boolean(authed && (isAdmin || operator?.role === 'admin'))
  return {
    canSubmitPublicIncident: true,
    canViewPublicIncidents: true,
    canViewFacilitiesAndRoutes: true,
    canRunTriage: authed,
    canCreateDispatch: authed,
    canAdvanceDispatch: authed,
    canResetBackendDemo: admin,
    operatorReadOnlyLabel: authed
      ? `${operator.display_name || operator.username} (@${operator.username})`
      : null,
    resetDenialReason: !authed
      ? 'Administrator sign-in is required to reset backend SQLite demo records.'
      : !admin
      ? `Insufficient permissions: role "${operator?.role || 'operator'}" cannot reset backend demo records (admin required).`
      : null,
  }
}

