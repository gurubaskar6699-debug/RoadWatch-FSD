import { useCallback, useEffect, useState } from 'react'
import { ApiError, checkBackendHealth } from '../api/client'
import * as incidentsApi from '../api/incidents'
import * as facilitiesApi from '../api/facilities'
import * as dispatchApi from '../api/dispatch'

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
  const [triageResult, setTriageResult] = useState(null)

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
      setIncidents(Array.isArray(incList) ? incList : [])
      setDispatches(Array.isArray(dispList) ? dispList : [])
      return { ok: true, incidents: incList, dispatches: dispList }
    } catch (error) {
      const message =
        error instanceof ApiError
          ? error.message
          : 'Unable to reach RoadSOS FastAPI backend.'
      setBackendStatus('offline')
      setHealthInfo(null)
      setBackendError(message)
      return { ok: false, error: message }
    } finally {
      setFlag('sync', false)
    }
  }, [])

  useEffect(() => {
    syncBackend()
  }, [syncBackend])

  const submitBackendIncident = useCallback(async (payload) => {
    setFlag('incidentSubmit', true)
    setBackendError(null)
    try {
      const created = await incidentsApi.createIncident(payload)
      setIncidents((prev) => [created, ...prev.filter((item) => item.id !== created.id)])
      setSelectedIncidentId(created.id)
      if (created.triage_assessment) {
        setTriageResult(created.triage_assessment)
      }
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
      setTriageResult(result)
      setIncidents((prev) =>
        prev.map((item) =>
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
        data?.recommendations?.some((rec) => rec.facility.id === prev) ? prev : firstId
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
      setDispatches((prev) => [created, ...prev.filter((d) => d.id !== created.id)])
      setDispatchHistory(created.events || [])
      setIncidents((prev) =>
        prev.map((inc) =>
          inc.id === created.incident_id ? { ...inc, status: 'dispatched' } : inc
        )
      )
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
    setFlag('dispatchAdvance', true)
    setBackendError(null)
    try {
      const updated = await dispatchApi.advanceDispatchStage(dispatchId, payload)
      setDispatches((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      )
      setDispatchHistory(updated.events || [])
      if (updated.current_stage === 'Resolved') {
        setIncidents((prev) =>
          prev.map((inc) =>
            inc.id === updated.incident_id ? { ...inc, status: 'resolved' } : inc
          )
        )
      }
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

  const selectedIncident =
    incidents.find((item) => item.id === selectedIncidentId) || incidents[0] || null

  const activeDispatchForSelected = selectedIncident
    ? dispatches.find((d) => d.incident_id === selectedIncident.id && d.status !== 'resolved') ||
      dispatches.find((d) => d.incident_id === selectedIncident.id) ||
      null
    : null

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
    triageResult: triageResult || selectedIncident?.triage_assessment || null,
    nearbyData,
    selectedFacilityId,
    setSelectedFacilityId,
    routeEstimate,
    dispatchHistory,
    activeDispatchForSelected,
    loading,
    submitBackendIncident,
    assessIncidentPriority,
    fetchNearbyFacilities,
    fetchRouteEstimate,
    createBackendDispatch,
    advanceBackendDispatch,
    loadDispatchHistory,
  }
}
