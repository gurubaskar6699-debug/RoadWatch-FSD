import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react'
import {
  citizenReports,
  mapIncidents,
  activityTimeline,
  liveAlerts,
} from '../data/mockData'
import {
  DISPATCH_STAGES,
  normalizeDispatch,
  createReportAndIncidentState,
  advanceReportStageState,
  updateIncidentStatusState,
  escalateIncidentToSosState,
  triggerSosDispatchState,
  advanceSosStageState,
  simulateEmergencyScenarioState,
  resetDemoDataState,
  syncBackendDispatchState,
} from './roadWatchLogic'

export { DISPATCH_STAGES }

const RoadWatchContext = createContext()

const STORAGE_KEY = 'roadwatch-fsd-state-v1'

function createInitialState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : null
    return {
      reports: parsed?.reports || citizenReports,
      incidents: parsed?.incidents || mapIncidents,
      activities: parsed?.activities || activityTimeline,
      alerts: parsed?.alerts || liveAlerts,
      sosDispatches: Array.isArray(parsed?.sosDispatches)
        ? parsed.sosDispatches.map(normalizeDispatch)
        : [],
      activeSosIncidentId: parsed?.activeSosIncidentId ?? null,
      selectedSosFacilityId: parsed?.selectedSosFacilityId ?? 1,
    }
  } catch {
    return {
      reports: citizenReports,
      incidents: mapIncidents,
      activities: activityTimeline,
      alerts: liveAlerts,
      sosDispatches: [],
      activeSosIncidentId: null,
      selectedSosFacilityId: 1,
    }
  }
}

export function RoadWatchProvider({ children }) {
  const [state, setState] = useState(createInitialState)
  const stateRef = useRef(state)
  stateRef.current = state

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // Ignore storage quota errors
    }
  }, [state])

  const commitState = useCallback((computeNext) => {
    const nextState = computeNext(stateRef.current)
    stateRef.current = nextState
    setState(nextState)
    return nextState
  }, [])

  const setSelectedSosFacilityId = useCallback(
    (valueOrUpdater) => {
      commitState((prev) => ({
        ...prev,
        selectedSosFacilityId:
          typeof valueOrUpdater === 'function'
            ? valueOrUpdater(prev.selectedSosFacilityId)
            : valueOrUpdater,
      }))
    },
    [commitState]
  )

  const addReport = useCallback(
    (payload) => {
      const { report, state: nextState } = createReportAndIncidentState(stateRef.current, payload)
      stateRef.current = nextState
      setState(nextState)
      return report
    },
    []
  )

  const advanceReportStage = useCallback(
    (reportId) => {
      commitState((prev) => advanceReportStageState(prev, reportId))
    },
    [commitState]
  )

  const updateIncidentStatus = useCallback(
    (incidentId, nextStatus) => {
      commitState((prev) => updateIncidentStatusState(prev, incidentId, nextStatus))
    },
    [commitState]
  )

  const selectSosIncident = useCallback(
    (incidentId) => {
      commitState((prev) => ({ ...prev, activeSosIncidentId: incidentId }))
    },
    [commitState]
  )

  const escalateIncidentToSos = useCallback(
    (incidentOrId) => {
      const { incident, state: nextState } = escalateIncidentToSosState(
        stateRef.current,
        incidentOrId
      )
      stateRef.current = nextState
      setState(nextState)
      return incident
    },
    []
  )

  const triggerSosDispatch = useCallback(
    (payload) => {
      const { duplicate, dispatch, state: nextState } = triggerSosDispatchState(
        stateRef.current,
        payload
      )
      stateRef.current = nextState
      setState(nextState)
      return { duplicate, dispatch }
    },
    []
  )

  const advanceSosStage = useCallback(
    (dispatchId, customNote = '') => {
      const { dispatch, state: nextState } = advanceSosStageState(
        stateRef.current,
        dispatchId,
        customNote
      )
      stateRef.current = nextState
      setState(nextState)
      return dispatch
    },
    []
  )

  const clearSosDispatch = useCallback(
    (id) => {
      commitState((prev) => ({
        ...prev,
        sosDispatches: prev.sosDispatches.filter((d) => d.id !== id),
      }))
    },
    [commitState]
  )

  const simulateEmergencyScenario = useCallback(() => {
    const result = simulateEmergencyScenarioState(stateRef.current)
    stateRef.current = result.state
    setState(result.state)
    if (result.duplicate) {
      return { duplicate: true, dispatch: result.dispatch }
    }
    return {
      duplicate: false,
      report: result.report,
      incident: result.incident,
      dispatch: result.dispatch,
    }
  }, [])

  const resetDemoData = useCallback(() => {
    commitState((prev) =>
      resetDemoDataState(prev, {
        citizenReports,
        mapIncidents,
        activityTimeline,
        liveAlerts,
      })
    )
  }, [commitState])

  const syncBackendDispatch = useCallback(
    ({ incidentId, dispatch }) => {
      commitState((prev) => syncBackendDispatchState(prev, { incidentId, dispatch }))
    },
    [commitState]
  )

  return (
    <RoadWatchContext.Provider
      value={{
        reports: state.reports,
        incidents: state.incidents,
        activities: state.activities,
        alerts: state.alerts,
        sosDispatches: state.sosDispatches,
        activeSosIncidentId: state.activeSosIncidentId,
        selectedSosFacilityId: state.selectedSosFacilityId,
        setSelectedSosFacilityId,
        addReport,
        advanceReportStage,
        updateIncidentStatus,
        selectSosIncident,
        escalateIncidentToSos,
        triggerSosDispatch,
        advanceSosStage,
        clearSosDispatch,
        simulateEmergencyScenario,
        resetDemoData,
        syncBackendDispatch,
      }}
    >
      {children}
    </RoadWatchContext.Provider>
  )
}

export function useRoadWatch() {
  const ctx = useContext(RoadWatchContext)
  if (!ctx) throw new Error('useRoadWatch must be used within RoadWatchProvider')
  return ctx
}
