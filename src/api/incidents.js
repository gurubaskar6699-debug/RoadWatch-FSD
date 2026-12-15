import { apiRequest } from './client'

export async function createIncident(payload) {
  return apiRequest('/api/incidents', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function listIncidents() {
  return apiRequest('/api/incidents')
}

export async function getIncident(id) {
  return apiRequest(`/api/incidents/${encodeURIComponent(id)}`)
}

export async function runTriage(id, payload = null) {
  return apiRequest(`/api/triage/${encodeURIComponent(id)}`, {
    method: 'POST',
    body: payload ? JSON.stringify(payload) : undefined,
  })
}
