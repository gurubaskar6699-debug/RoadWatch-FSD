/**
 * Pure null-safe selectors and state updaters shared with useEmergencyData
 * so dispatch transitions, missing dispatches, and incident switching are
 * deterministic and unit-tested without DOM/browser coupling.
 */

export function sanitizeEntityList(items) {
  return Array.isArray(items) ? items.filter((item) => Boolean(item && item.id != null)) : []
}

export function resolveSelectedIncident(incidents, selectedIncidentId) {
  const safeList = sanitizeEntityList(incidents)
  if (safeList.length === 0) return null
  if (selectedIncidentId != null) {
    const matched = safeList.find((item) => item.id === selectedIncidentId)
    if (matched) return matched
  }
  return safeList[0] || null
}

export function resolveActiveDispatch(dispatches, selectedIncident) {
  if (!selectedIncident || selectedIncident.id == null) return null
  const safeDispatches = sanitizeEntityList(dispatches)
  return (
    safeDispatches.find(
      (d) => d.incident_id === selectedIncident.id && d.status !== 'resolved'
    ) ||
    safeDispatches.find((d) => d.incident_id === selectedIncident.id) ||
    null
  )
}

export function resolveTriageForSelectedIncident(selectedIncident, triageByIncidentId = {}) {
  if (!selectedIncident || selectedIncident.id == null) return null
  const map = triageByIncidentId && typeof triageByIncidentId === 'object' ? triageByIncidentId : {}
  if (Object.prototype.hasOwnProperty.call(map, selectedIncident.id)) {
    return map[selectedIncident.id] || null
  }
  return selectedIncident.triage_assessment || null
}

export function applyDispatchTransition(dispatches, updatedDispatch) {
  const safeDispatches = sanitizeEntityList(dispatches)
  if (!updatedDispatch || updatedDispatch.id == null) {
    return safeDispatches
  }
  let replaced = false
  const next = safeDispatches.map((item) => {
    if (item.id === updatedDispatch.id) {
      replaced = true
      return updatedDispatch
    }
    return item
  })
  return replaced ? next : [updatedDispatch, ...next]
}

export function applyIncidentStatusFromDispatch(incidents, updatedDispatch) {
  const safeIncidents = sanitizeEntityList(incidents)
  if (!updatedDispatch || updatedDispatch.incident_id == null) {
    return safeIncidents
  }
  const nextStatus =
    updatedDispatch.current_stage === 'Resolved'
      ? 'resolved'
      : updatedDispatch.current_stage_index >= 2
      ? 'dispatched'
      : 'escalated'

  return safeIncidents.map((inc) =>
    inc.id === updatedDispatch.incident_id ? { ...inc, status: nextStatus } : inc
  )
}
