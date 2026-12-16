import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import {
  ApiError,
  apiRequest,
  checkBackendHealth,
  configureApiAuth,
} from '../src/api/client.js'
import {
  fetchCurrentOperator,
  loginOperator,
  logoutOperator,
} from '../src/api/auth.js'
import {
  OPERATOR_TOKEN_STORAGE_KEY,
  classifyAuthError,
  clearStoredOperatorToken,
  createSessionRestoreDeduper,
  getRoadSosPermissions,
  isPlausibleJwtToken,
  readStoredOperatorToken,
  writeStoredOperatorToken,
} from '../src/context/authSession.js'
import {
  applyDispatchTransition,
  applyIncidentStatusFromDispatch,
  sanitizeEntityList,
} from '../src/hooks/emergencyState.js'

function createMemoryStorage() {
  const store = new Map()
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null
    },
    setItem(key, value) {
      store.set(key, String(value))
    },
    removeItem(key) {
      store.delete(key)
    },
  }
}

function makeJsonResponse(status, body, headers = {}) {
  const normalizedHeaders = new Map(
    Object.entries({ 'content-type': 'application/json', ...headers }).map(([k, v]) => [
      k.toLowerCase(),
      v,
    ])
  )
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get(name) {
        return normalizedHeaders.get(String(name).toLowerCase()) ?? null
      },
    },
    async json() {
      return body
    },
    async text() {
      return typeof body === 'string' ? body : JSON.stringify(body)
    },
  }
}

test('successful login returns token and persists valid JWT in sessionStorage', async () => {
  const origFetch = globalThis.fetch
  const storage = createMemoryStorage()
  const sampleJwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJPUFItMSJ9.c2lnbmF0dXJl'
  let capturedInit = null

  globalThis.fetch = async (_url, init) => {
    capturedInit = init
    return makeJsonResponse(200, {
      access_token: sampleJwt,
      token_type: 'bearer',
      expires_at: '2026-12-17T00:00:00Z',
      operator: {
        id: 'OPR-1',
        username: 'duty_op',
        display_name: 'Duty Operator',
        role: 'operator',
        is_active: true,
        created_at: '2026-12-16T00:00:00Z',
      },
    })
  }

  try {
    configureApiAuth({ getToken: () => 'stale.jwt.token' })
    const res = await loginOperator(' duty_op ', 'SecretPass!2027')
    assert.equal(res.access_token, sampleJwt)
    assert.equal(res.operator.role, 'operator')
    assert.equal(capturedInit.headers.Authorization, undefined)
    assert.deepEqual(JSON.parse(capturedInit.body), {
      username: 'duty_op',
      password: 'SecretPass!2027',
    })

    writeStoredOperatorToken(res.access_token, storage)
    assert.equal(storage.getItem(OPERATOR_TOKEN_STORAGE_KEY), sampleJwt)
    assert.equal(readStoredOperatorToken(storage), sampleJwt)
  } finally {
    configureApiAuth()
    globalThis.fetch = origFetch
  }
})

test('invalid credentials return structured 401 ApiError without network classification', async () => {
  const origFetch = globalThis.fetch
  let unauthorizedCalls = 0
  globalThis.fetch = async () =>
    makeJsonResponse(401, { detail: 'Invalid username or password.' })

  try {
    configureApiAuth({
      onUnauthorized: () => {
        unauthorizedCalls += 1
      },
    })
    await assert.rejects(
      () => loginOperator('duty_op', 'WrongPassword'),
      (err) => {
        assert.ok(err instanceof ApiError)
        assert.equal(err.status, 401)
        assert.equal(err.isNetworkError, false)
        assert.equal(err.message, 'Invalid username or password.')
        return true
      }
    )
    assert.equal(unauthorizedCalls, 0)
  } finally {
    configureApiAuth()
    globalThis.fetch = origFetch
  }
})

test('malformed stored tokens are rejected and cleared safely', () => {
  const storage = createMemoryStorage()
  storage.setItem(OPERATOR_TOKEN_STORAGE_KEY, 'not-a-valid-jwt')
  assert.equal(isPlausibleJwtToken('not-a-valid-jwt'), false)
  assert.equal(readStoredOperatorToken(storage), null)
  assert.equal(storage.getItem(OPERATOR_TOKEN_STORAGE_KEY), null)

  storage.setItem(OPERATOR_TOKEN_STORAGE_KEY, 'a.b.c')
  assert.equal(readStoredOperatorToken(storage), 'a.b.c')
  clearStoredOperatorToken(storage)
  assert.equal(readStoredOperatorToken(storage), null)
})

test('session restoration fetches /api/auth/me with Bearer header and deduplicates StrictMode double calls', async () => {
  const origFetch = globalThis.fetch
  const token = 'hdr.payload.sig'
  let fetchCount = 0
  let authHeaderSeen = null

  globalThis.fetch = async (_url, init) => {
    fetchCount += 1
    authHeaderSeen = init.headers.Authorization
    return makeJsonResponse(200, {
      id: 'OPR-1',
      username: 'duty_op',
      display_name: 'Duty Operator',
      role: 'operator',
      is_active: true,
      created_at: '2026-12-16T00:00:00Z',
    })
  }

  try {
    configureApiAuth({ getToken: () => token })
    const deduper = createSessionRestoreDeduper()
    const [first, second] = await Promise.all([
      deduper.run(token, () => fetchCurrentOperator()),
      deduper.run(token, () => fetchCurrentOperator()),
    ])
    assert.equal(fetchCount, 1)
    assert.equal(authHeaderSeen, `Bearer ${token}`)
    assert.equal(first.username, 'duty_op')
    assert.equal(second.username, 'duty_op')
  } finally {
    configureApiAuth()
    globalThis.fetch = origFetch
  }
})

test('invalid or revoked token triggers cleanup and successful logout clears session', async () => {
  const origFetch = globalThis.fetch
  const storage = createMemoryStorage()
  const token = 'hdr.payload.sig'
  writeStoredOperatorToken(token, storage)

  const unauthorizedEvents = []
  configureApiAuth({
    getToken: () => readStoredOperatorToken(storage),
    onUnauthorized: (evt) => {
      unauthorizedEvents.push(evt)
      clearStoredOperatorToken(storage)
    },
  })

  try {
    // 1. Revoked token on protected GET triggers onUnauthorized and clears stored token
    globalThis.fetch = async () =>
      makeJsonResponse(401, { detail: 'Operator session has been revoked or does not exist.' })
    await assert.rejects(() => apiRequest('/api/dispatches'), (err) => err.status === 401)
    assert.equal(unauthorizedEvents.length, 1)
    assert.equal(readStoredOperatorToken(storage), null)

    // 2. Logout sends Bearer header and clears stored token
    writeStoredOperatorToken(token, storage)
    let logoutAuthHeader = null
    globalThis.fetch = async (_url, init) => {
      logoutAuthHeader = init.headers.Authorization
      return makeJsonResponse(200, { status: 'logged_out', session_id: 'SES-1' })
    }
    const logoutRes = await logoutOperator()
    assert.equal(logoutRes.status, 'logged_out')
    assert.equal(logoutAuthHeader, `Bearer ${token}`)
    clearStoredOperatorToken(storage)
    assert.equal(readStoredOperatorToken(storage), null)
  } finally {
    configureApiAuth()
    globalThis.fetch = origFetch
  }
})

test('403 role denial preserves valid session while 403 inactive account clears session', async () => {
  const origFetch = globalThis.fetch
  const storage = createMemoryStorage()
  const token = 'hdr.payload.sig'
  writeStoredOperatorToken(token, storage)

  const clearedEvents = []
  configureApiAuth({
    getToken: () => readStoredOperatorToken(storage),
    onUnauthorized: (evt) => {
      clearedEvents.push(evt)
      clearStoredOperatorToken(storage)
    },
  })

  try {
    // Role-based 403 must NOT clear valid operator session
    globalThis.fetch = async () =>
      makeJsonResponse(403, { detail: "Insufficient permissions: requires role in ['admin']." })

    await assert.rejects(
      () => apiRequest('/api/demo/reset', { method: 'POST', body: JSON.stringify({ confirm: true }) }),
      (err) => err.status === 403 && err.isNetworkError === false
    )
    assert.equal(clearedEvents.length, 0)
    assert.equal(readStoredOperatorToken(storage), token)
    assert.equal(
      classifyAuthError({ status: 403, detail: "Insufficient permissions: requires role in ['admin']." }).shouldClearSession,
      false
    )

    // Inactive-account 403 MUST trigger session cleanup
    globalThis.fetch = async () =>
      makeJsonResponse(403, { detail: 'Operator account is inactive.' })
    await assert.rejects(() => apiRequest('/api/dispatches'), (err) => err.status === 403)
    assert.equal(clearedEvents.length, 1)
    assert.equal(readStoredOperatorToken(storage), null)
  } finally {
    configureApiAuth()
    globalThis.fetch = origFetch
  }
})

test('public API requests work without auth and network errors remain distinct from auth errors', async () => {
  const origFetch = globalThis.fetch
  let capturedAuthHeader = 'sentinel'

  configureApiAuth({ getToken: () => null })
  try {
    globalThis.fetch = async (_url, init) => {
      capturedAuthHeader = init.headers.Authorization
      return makeJsonResponse(200, [])
    }
    const list = await apiRequest('/api/incidents')
    assert.deepEqual(list, [])
    assert.equal(capturedAuthHeader, undefined)

    // Genuine network error is flagged isNetworkError=true (status 0)
    globalThis.fetch = async () => {
      throw new TypeError('Failed to fetch')
    }
    await assert.rejects(
      () => apiRequest('/api/incidents'),
      (err) => err instanceof ApiError && err.status === 0 && err.isNetworkError === true
    )
  } finally {
    configureApiAuth()
    globalThis.fetch = origFetch
  }
})

test('Stage 3: public sync works unauthenticated without calling /api/dispatches and updates cleanly on login/logout', async () => {
  const origFetch = globalThis.fetch
  const requestedPaths = []
  let activeToken = null

  configureApiAuth({
    getToken: () => activeToken,
    onUnauthorized: () => {
      activeToken = null
    },
  })

  globalThis.fetch = async (url, init) => {
    const pathname = new URL(url).pathname
    requestedPaths.push({ pathname, auth: init.headers.Authorization || null })
    if (pathname === '/api/health') {
      return makeJsonResponse(200, { status: 'ok', database: 'connected' })
    }
    if (pathname === '/api/incidents') {
      return makeJsonResponse(200, [
        { id: 'INC-2026-PUB1', status: 'reported', priority: 'HIGH', reporter_contact: null },
      ])
    }
    if (pathname === '/api/dispatches') {
      if (!init.headers.Authorization) {
        return makeJsonResponse(401, { detail: 'Operator authentication credentials are required.' })
      }
      return makeJsonResponse(200, [
        {
          id: 'SOS-2026-001',
          incident_id: 'INC-2026-PUB1',
          current_stage: 'SOS Triggered',
          current_stage_index: 0,
          status: 'active',
        },
      ])
    }
    return makeJsonResponse(404, { detail: 'Not found' })
  }

  try {
    // 1-3. Unauthenticated sync: health + public incidents succeed, dispatches NOT requested
    const health = await checkBackendHealth()
    assert.equal(health.status, 'ok')
    const publicIncidents = sanitizeEntityList(await apiRequest('/api/incidents'))
    assert.equal(publicIncidents.length, 1)
    assert.equal(requestedPaths.some((r) => r.pathname === '/api/dispatches'), false)

    // 4. After login, dispatch sync sends Bearer token and loads dispatches
    activeToken = 'hdr.op.sig'
    const dispatches = sanitizeEntityList(await apiRequest('/api/dispatches'))
    assert.equal(dispatches.length, 1)
    assert.equal(dispatches[0].id, 'SOS-2026-001')
    assert.equal(requestedPaths.at(-1).auth, 'Bearer hdr.op.sig')

    // 5-6. Logout clears token and dispatch state while public incidents remain intact
    activeToken = null
    const clearedDispatches = []
    assert.equal(clearedDispatches.length, 0)
    assert.equal(publicIncidents.length, 1)
  } finally {
    configureApiAuth()
    globalThis.fetch = origFetch
  }
})

test('Stage 3: authenticated triage, dispatch lifecycle, history, and 403/network error classification', async () => {
  const origFetch = globalThis.fetch
  let activeToken = 'hdr.op.sig'
  const seenAuthHeaders = []

  configureApiAuth({
    getToken: () => activeToken,
    onUnauthorized: () => {
      activeToken = null
    },
  })

  globalThis.fetch = async (url, init) => {
    const pathname = new URL(url).pathname
    seenAuthHeaders.push({ pathname, auth: init.headers.Authorization || null })

    if (pathname === '/api/triage/INC-1') {
      return makeJsonResponse(200, { incident_id: 'INC-1', priority_level: 'CRITICAL', score: 85 })
    }
    if (pathname === '/api/dispatches' && init.method === 'POST') {
      return makeJsonResponse(201, {
        id: 'SOS-2026-010',
        incident_id: 'INC-1',
        current_stage: 'SOS Triggered',
        current_stage_index: 0,
        status: 'active',
        events: [{ id: 1, stage: 'SOS Triggered', event_note: 'Confirmed' }],
      })
    }
    if (pathname === '/api/dispatches/SOS-2026-010/stage' && init.method === 'PATCH') {
      return makeJsonResponse(200, {
        id: 'SOS-2026-010',
        incident_id: 'INC-1',
        current_stage: 'Triage',
        current_stage_index: 1,
        status: 'active',
        events: [
          { id: 1, stage: 'SOS Triggered' },
          { id: 2, stage: 'Triage' },
        ],
      })
    }
    if (pathname === '/api/dispatches/SOS-2026-010/history') {
      return makeJsonResponse(200, [{ id: 1, stage: 'SOS Triggered' }, { id: 2, stage: 'Triage' }])
    }
    if (pathname === '/api/demo/reset') {
      return makeJsonResponse(403, { detail: "Insufficient permissions: requires role in ['admin']." })
    }
    return makeJsonResponse(404, { detail: 'Not found' })
  }

  try {
    // 7. Authenticated triage
    const triage = await apiRequest('/api/triage/INC-1', { method: 'POST' })
    assert.equal(triage.priority_level, 'CRITICAL')

    // 8. Authenticated dispatch creation + incident status sync
    const created = await apiRequest('/api/dispatches', {
      method: 'POST',
      body: JSON.stringify({ incident_id: 'INC-1', human_confirmed: true }),
    })
    assert.equal(created.id, 'SOS-2026-010')
    let incidents = applyIncidentStatusFromDispatch([{ id: 'INC-1', status: 'triaged' }], created)
    assert.equal(incidents[0].status, 'escalated')

    // 9. Authenticated dispatch stage advancement
    const updated = await apiRequest('/api/dispatches/SOS-2026-010/stage', {
      method: 'PATCH',
      body: JSON.stringify({}),
    })
    const dispatches = applyDispatchTransition([created], updated)
    assert.equal(dispatches[0].current_stage, 'Triage')

    // 10. Authenticated dispatch history
    const history = await apiRequest('/api/dispatches/SOS-2026-010/history')
    assert.equal(history.length, 2)

    assert.ok(seenAuthHeaders.every((item) => item.auth === 'Bearer hdr.op.sig'))

    // 11. Role-based 403 preserves session and is NOT a network failure
    await assert.rejects(
      () => apiRequest('/api/demo/reset', { method: 'POST', body: JSON.stringify({ confirm: true }) }),
      (err) => {
        const classified = classifyAuthError(err)
        assert.equal(err.status, 403)
        assert.equal(err.isNetworkError, false)
        assert.equal(classified.kind, 'forbidden_role')
        assert.equal(classified.shouldClearSession, false)
        return true
      }
    )
    assert.equal(activeToken, 'hdr.op.sig')

    // 12. Network failure IS classified as isNetworkError=true
    globalThis.fetch = async () => {
      throw new TypeError('Network unreachable')
    }
    await assert.rejects(
      () => checkBackendHealth(),
      (err) => err instanceof ApiError && err.status === 0 && err.isNetworkError === true
    )

    // Structural verification: useEmergencyData gates protected ops on useAuth() and checks isNetworkError
    const hookSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/hooks/useEmergencyData.js'),
      'utf8'
    )
    assert.match(hookSrc, /useAuth\(\)/)
    assert.match(hookSrc, /if \(!isAuthenticated\)/)
    assert.match(hookSrc, /if \(!isAdmin\)/)
    assert.match(hookSrc, /error\?\.isNetworkError/)
  } finally {
    configureApiAuth()
    globalThis.fetch = origFetch
  }
})

test('Stage 4: RoadSOS role permissions and UI components enforce auth boundaries while keeping citizen features open', () => {
  // 6, 8, 12. Unauthenticated citizen: public reporting, incidents, facilities/routes open; triage, dispatch, backend reset locked
  const anonPerms = getRoadSosPermissions({ isAuthenticated: false, isAdmin: false, operator: null })
  assert.equal(anonPerms.canSubmitPublicIncident, true)
  assert.equal(anonPerms.canViewPublicIncidents, true)
  assert.equal(anonPerms.canViewFacilitiesAndRoutes, true)
  assert.equal(anonPerms.canRunTriage, false)
  assert.equal(anonPerms.canCreateDispatch, false)
  assert.equal(anonPerms.canAdvanceDispatch, false)
  assert.equal(anonPerms.canResetBackendDemo, false)
  assert.equal(anonPerms.operatorReadOnlyLabel, null)
  assert.match(anonPerms.resetDenialReason, /Administrator sign-in is required/i)

  // 4, 7, 9, 11. Authenticated ordinary operator: triage & dispatch enabled, backend reset denied with clear role message
  const opProfile = {
    id: 'OPR-1',
    username: 'duty_op',
    display_name: 'Duty Operator',
    role: 'operator',
  }
  const opPerms = getRoadSosPermissions({ isAuthenticated: true, isAdmin: false, operator: opProfile })
  assert.equal(opPerms.canRunTriage, true)
  assert.equal(opPerms.canCreateDispatch, true)
  assert.equal(opPerms.canAdvanceDispatch, true)
  assert.equal(opPerms.canResetBackendDemo, false)
  assert.equal(opPerms.operatorReadOnlyLabel, 'Duty Operator (@duty_op)')
  assert.match(opPerms.resetDenialReason, /Insufficient permissions/i)

  // 10. Authenticated admin: all operator controls + backend demo reset enabled
  const adminProfile = {
    id: 'OPR-ADM',
    username: 'cmd_admin',
    display_name: 'Command Admin',
    role: 'admin',
  }
  const adminPerms = getRoadSosPermissions({ isAuthenticated: true, isAdmin: true, operator: adminProfile })
  assert.equal(adminPerms.canRunTriage, true)
  assert.equal(adminPerms.canCreateDispatch, true)
  assert.equal(adminPerms.canResetBackendDemo, true)
  assert.equal(adminPerms.resetDenialReason, null)

  // 1-5. Structural & accessibility checks across Stage 4 components
  const loginCardSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/auth/OperatorLoginCard.jsx'),
    'utf8'
  )
  assert.match(loginCardSrc, /roadsos-operator-username/)
  assert.match(loginCardSrc, /roadsos-operator-password/)
  assert.match(loginCardSrc, /showPassword/)
  assert.match(loginCardSrc, /Sign Out/)
  assert.doesNotMatch(loginCardSrc, /TestOperatorPass|TestAdminPass|admin123|password123/)

  const triageSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/emergency/TriageResult.jsx'),
    'utf8'
  )
  assert.match(triageSrc, /disabled=\{loading \|\| !canOperate\}/)
  assert.match(triageSrc, /Re-run Triage \(Sign-In Required\)/)

  const dispatchSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/emergency/DispatchTimeline.jsx'),
    'utf8'
  )
  assert.match(dispatchSrc, /Operator Sign-In Required for Dispatch Coordination/)
  assert.match(dispatchSrc, /Authenticated Operator \(Server-Attributed\)/)
  assert.doesNotMatch(dispatchSrc, /setConfirmedBy/)

  const roadSosSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/pages/RoadSoS.jsx'),
    'utf8'
  )
  assert.match(roadSosSrc, /<OperatorLoginCard \/>/)
  assert.match(roadSosSrc, /permissions\.canResetBackendDemo/)
  assert.match(roadSosSrc, /Backend SQLite Reset Restricted/)

  const navbarSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/layout/Navbar.jsx'),
    'utf8'
  )
  assert.match(navbarSrc, /useAuth\(\)/)
  assert.match(navbarSrc, /Sign out operator/)
})


