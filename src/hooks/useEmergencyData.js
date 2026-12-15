import { useCallback, useEffect, useState } from 'react'
import { ApiError, FRIENDLY_OFFLINE_MESSAGE, checkBackendHealth } from '../api/client'
import * as incidentsApi from '../api/incidents'
import * as facilitiesApi from '../api/facilities'
import * as dispatchApi from '../api/dispatch'
import {
  applyDispatchTransition,
  applyIncidentStatusFromDispatch,
  resolveActiveDispatch,
  resolveSelectedIncident,
  resolveTriageForSelectedIncident,
  sanitizeEntityList,
} from './emergencyState'

/**
 * Coordinates communication with the RoadSOS FastAPI backend while preserving
 * explicit provenance tracking (Backend-persisted vs Local demonstration fallback).
 * Never silently masks backend failures as backend successes.
 */
export function useEmergencyData() {
  const [backendStatus, setBackendStatus] = useState('checking')
  const [healthInfo, setHealthInfo] = useState(null)
  const [backendError, setBackendError] = useState(null)

  const [incidents, setIncidents] = useState([])
  const [dispatches, setDispatches] = useState([])
  const [selectedIncidentId, setSelectedIncidentId] = useState(null)
  const [triageByIncidentId, setTriageByIncidentId] = useState({})

  const [nearbyData, setNearbyData] = useState(null)
  const [selectedFacilityId, setSelectedFacilityId] = useState(null)
  const [routeEstimate, setRouteEstimate] = useState(null)
  const [dispatchHistory, setDispatchHistory] = useState([])

  const [loading, setLoading] = useState({
    sync: false,
    incidentSubmit: false,
    triage: false,
    facilities: false,
    route: false,
    dispatchCreate: false,
    dispatchAdvance: false,
    history: false,
    demoReset: false,
  })

  const setFlag = (key, value) => {
    setLoading((prev) => ({ ...prev, [key]: value }))
  }

  const clearError = useCallback(() => setBackendError(null), [])

  const syncBackend = useCallback(async () => {
    setFlag('sync', true)
    try {
      const health = await checkBackendHealth()
      setHealthInfo(health)
      setBackendStatus('connected')
      setBackendError(null)

      const [incList, dispList] = await Promise.all([
        incidentsApi.listIncidents(),
        dispatchApi.listDispatches(),
      ])
      const safeIncidents = sanitizeEntityList(incList)
      const safeDispatches = sanitizeEntityList(dispList)
      setIncidents(safeIncidents)
      setDispatches(safeDispatches)
      return { ok: true, incidents: safeIncidents, dispatches: safeDispatches }
    } catch (error) {
      const message =
        error instanceof ApiError ? error.message : FRIENDLY_OFFLINE_MESSAGE
      setBackendStatus('offline')
      setHealthInfo(null)
      setBackendError(message)
      return { ok: false, error: message, isNetworkError: Boolean(error?.isNetworkError) }
    } finally {
      setFlag('sync', false)
    }
  }, [])

  useEffect(() => {
    syncBackend()
  }, [syncBackend])

  const lookupIncidentById = useCallback(async (incidentId) => {
    if (!incidentId && incidentId !== 0) {
      return { found: false, status: 400, error: 'Incident ID is required.' }
    }
    const targetId = String(incidentId).trim()
    setFlag('sync', true)
    try {
      const fetched = await incidentsApi.getIncident(targetId)
      if (!fetched || fetched.id == null) {
        return { found: false, status: 500, error: 'Invalid incident payload returned.' }
      }
      setIncidents((prev) => [
        fetched,
        ...sanitizeEntityList(prev).filter((item) => item.id !== fetched.id),
      ])
      setSelectedIncidentId(fetched.id)
      setTriageByIncidentId((prev) => ({
        ...prev,
        [fetched.id]: fetched.triage_assessment || null,
      }))
      setBackendStatus('connected')
      setBackendError(null)
      return { found: true, incident: fetched }
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        setBackendStatus('connected')
        return { found: false, status: 404, error: error.message }
      }
      const message = error instanceof ApiError ? error.message : FRIENDLY_OFFLINE_MESSAGE
      if (error?.isNetworkError) {
        setBackendStatus('offline')
      }
      return { found: false, isNetworkError: Boolean(error?.isNetworkError), error: message }
    } finally {
      setFlag('sync', false)
    }
  }, [])

  const resetDemoRecords = useCallback(async () => {
    setFlag('demoReset', true)
    setBackendError(null)
    try {
      const summary = await dispatchApi.resetBackendDemoData(true)
      const [incList, dispList] = await Promise.all([
        incidentsApi.listIncidents(),
        dispatchApi.listDispatches(),
      ])
      const nextIncidents = sanitizeEntityList(incList)
      const nextDispatches = sanitizeEntityList(dispList)
      setIncidents(nextIncidents)
      setDispatches(nextDispatches)
      setSelectedIncidentId((prev) =>
        prev && nextIncidents.some((item) => item.id === prev) ? prev : nextIncidents[0]?.id || null
      )
      setTriageByIncidentId((prev) => {
        const nextMap = {}
        for (const inc of nextIncidents) {
          nextMap[inc.id] = prev[inc.id] || inc.triage_assessment || null
        }
        return nextMap
      })
      setBackendStatus('connected')
      return { ok: true, summary }
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'Backend demo reset failed.'
      if (error?.isNetworkError) {
        setBackendStatus('offline')
      }
      setBackendError(message)
      return { ok: false, error: message, isNetworkError: Boolean(error?.isNetworkError) }
    } finally {
      setFlag('demoReset', false)
    }
  }, [])

  const submitBackendIncident = useCallback(async (payload) => {
    setFlag('incidentSubmit', true)
    setBackendError(null)
    try {
      const created = await incidentsApi.createIncident(payload)
      if (!created || created.id == null) {
        throw new ApiError('Backend returned an invalid incident payload.')
      }
      setIncidents((prev) => [
        created,
        ...sanitizeEntityList(prev).filter((item) => item.id !== created.id),
      ])
      setSelectedIncidentId(created.id)
      setTriageByIncidentId((prev) => ({
        ...prev,
        [created.id]: created.triage_assessment || null,
      }))
      setBackendStatus('connected')
      return { ok: true, incident: created, source: 'backend' }
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'Incident submission failed.'
      if (error instanceof ApiError && error.isNetworkError) {
        setBackendStatus('offline')
      }
      setBackendError(message)
      return {
        ok: false,
        error: message,
        isNetworkError: Boolean(error?.isNetworkError),
      }
    } finally {
      setFlag('incidentSubmit', false)
    }
  }, [])

  const assessIncidentPriority = useCallback(async (incidentId) => {
    if (!incidentId) return { ok: false, error: 'Incident ID is required for triage.' }
    setFlag('triage', true)
    setBackendError(null)
    try {
      const result = await incidentsApi.runTriage(incidentId)
      if (!result || !result.priority_level) {
        throw new ApiError('Backend returned an invalid triage response.')
      }
      setTriageByIncidentId((prev) => ({ ...prev, [incidentId]: result }))
      setIncidents((prev) =>
        sanitizeEntityList(prev).map((item) =>
          item.id === incidentId
            ? { ...item, priority: result.priority_level, triage_assessment: result }
            : item
        )
      )
      return { ok: true, triage: result }
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'Triage assessment failed.'
      setBackendError(message)
      return { ok: false, error: message }
    } finally {
      setFlag('triage', false)
    }
  }, [])

  const fetchNearbyFacilities = useCallback(async (lat, lng, facilityType = null) => {
    if (lat == null || lng == null) {
      return { ok: false, error: 'Coordinates are required to search nearby facilities.' }
    }
    setFlag('facilities', true)
    setBackendError(null)
    try {
      const data = await facilitiesApi.getNearbyFacilities(lat, lng, 5, facilityType)
      setNearbyData(data)
      const firstId = data?.recommendations?.[0]?.facility?.id || null
      setSelectedFacilityId((prev) =>
        data?.recommendations?.some((rec) => rec?.facility?.id === prev) ? prev : firstId
      )
      return { ok: true, data }
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'Facility lookup failed.'
      setBackendError(message)
      return { ok: false, error: message }
    } finally {
      setFlag('facilities', false)
    }
  }, [])

  const fetchRouteEstimate = useCallback(async (originLat, originLng, destLat, destLng) => {
    if ([originLat, originLng, destLat, destLng].some((v) => v == null || Number.isNaN(Number(v)))) {
      return { ok: false, error: 'Origin and destination coordinates are required for routing.' }
    }
    setFlag('route', true)
    setBackendError(null)
    try {
      const route = await facilitiesApi.estimateRoute(originLat, originLng, destLat, destLng)
      setRouteEstimate(route)
      return { ok: true, route }
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'Route estimation failed.'
      setBackendError(message)
      return { ok: false, error: message }
    } finally {
      setFlag('route', false)
    }
  }, [])

  const createBackendDispatch = useCallback(async (payload) => {
    setFlag('dispatchCreate', true)
    setBackendError(null)
    try {
      const created = await dispatchApi.createDispatch(payload)
      if (!created || created.id == null) {
        throw new ApiError('Backend returned an invalid dispatch payload.')
      }
      setDispatches((prev) => [
        created,
        ...sanitizeEntityList(prev).filter((d) => d.id !== created.id),
      ])
      setDispatchHistory(Array.isArray(created.events) ? created.events : [])
      setIncidents((prev) => applyIncidentStatusFromDispatch(prev, created))
      return { ok: true, dispatch: created }
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'Failed to create dispatch.'
      setBackendError(message)
      return { ok: false, error: message, status: error?.status || 0 }
    } finally {
      setFlag('dispatchCreate', false)
    }
  }, [])

  const advanceBackendDispatch = useCallback(async (dispatchId, payload = {}) => {
    if (!dispatchId) {
      return { ok: false, error: 'Dispatch ID is required to advance stage.' }
    }
    setFlag('dispatchAdvance', true)
    setBackendError(null)
    try {
      const updated = await dispatchApi.advanceDispatchStage(dispatchId, payload)
      if (!updated || updated.id == null) {
        throw new ApiError('Backend returned an invalid dispatch update payload.')
      }
      setDispatches((prev) => applyDispatchTransition(prev, updated))
      setDispatchHistory(Array.isArray(updated.events) ? updated.events : [])
      setIncidents((prev) => applyIncidentStatusFromDispatch(prev, updated))
      return { ok: true, dispatch: updated }
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'Failed to advance dispatch stage.'
      setBackendError(message)
      return { ok: false, error: message }
    } finally {
      setFlag('dispatchAdvance', false)
    }
  }, [])

  const loadDispatchHistory = useCallback(async (dispatchId) => {
    if (!dispatchId) {
      setDispatchHistory([])
      return { ok: true, events: [] }
    }
    setFlag('history', true)
    try {
      const events = await dispatchApi.getDispatchHistory(dispatchId)
      setDispatchHistory(Array.isArray(events) ? events : [])
      return { ok: true, events }
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'Unable to load dispatch history.'
      setBackendError(message)
      return { ok: false, error: message }
    } finally {
      setFlag('history', false)
    }
  }, [])

  const selectedIncident = resolveSelectedIncident(incidents, selectedIncidentId)
  const activeDispatchForSelected = resolveActiveDispatch(dispatches, selectedIncident)
  const resolvedTriageResult = resolveTriageForSelectedIncident(
    selectedIncident,
    triageByIncidentId
  )

  return {
    backendStatus,
    healthInfo,
    backendError,
    clearError,
    syncBackend,
    incidents,
    dispatches,
    selectedIncident,
    selectedIncidentId: selectedIncident?.id || null,
    setSelectedIncidentId,
    triageResult: resolvedTriageResult,
    nearbyData,
    selectedFacilityId,
    setSelectedFacilityId,
    routeEstimate,
    dispatchHistory,
    activeDispatchForSelected,
    loading,
    submitBackendIncident,
    lookupIncidentById,
    resetDemoRecords,
    assessIncidentPriority,
    fetchNearbyFacilities,
    fetchRouteEstimate,
    createBackendDispatch,
    advanceBackendDispatch,
    loadDispatchHistory,
  }
}
