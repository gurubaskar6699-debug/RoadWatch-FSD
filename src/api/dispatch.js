import { apiRequest } from './client'

export async function createDispatch(payload) {
  return apiRequest('/api/dispatches', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function listDispatches() {
  return apiRequest('/api/dispatches')
}

export async function getDispatch(id) {
  return apiRequest(`/api/dispatches/${encodeURIComponent(id)}`)
}

export async function advanceDispatchStage(id, payload = {}) {
  return apiRequest(`/api/dispatches/${encodeURIComponent(id)}/stage`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export async function getDispatchHistory(id) {
  return apiRequest(`/api/dispatches/${encodeURIComponent(id)}/history`)
}

export async function resetBackendDemoData(confirm = true) {
  return apiRequest('/api/demo/reset', {
    method: 'POST',
    body: JSON.stringify({ confirm: Boolean(confirm) }),
  })
}
