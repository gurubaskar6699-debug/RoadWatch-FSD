import React, { createContext, useContext, useState, useEffect } from 'react'
import {
  citizenReports,
  mapIncidents,
  activityTimeline,
  liveAlerts,
} from '../data/mockData'

const RoadWatchContext = createContext()

const STORAGE_KEY = 'roadwatch-fsd-state-v1'

export const DISPATCH_STAGES = [
  'SOS Triggered',
  'Triage',
  'Responder Assigned',
  'En Route',
  'On Scene',
  'Hospital Handover',
  'Resolved',
]

const ISSUE_TO_TYPE = {
  'Pothole Cluster': 'pothole',
  'Pothole': 'pothole',
  'Surface Damage': 'surface_damage',
  'Surface Crack': 'surface_damage',
  'Waterlogging': 'waterlogging',
  'Traffic Hazard': 'traffic_hazard',
  'Road Accident': 'road_accident',
}

const DEFAULT_COORDS = [
  { lat: 12.9716, lng: 77.5946 },
  { lat: 12.9352, lng: 77.6245 },
  { lat: 12.9784, lng: 77.6408 },
  { lat: 12.9592, lng: 77.6974 },
  { lat: 12.9141, lng: 77.6412 },
]

let monotonicCounter = 0

function nextShortToken() {
  monotonicCounter += 1
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().slice(0, 6).toUpperCase()
  }
  return `${Date.now().toString(36).toUpperCase()}${monotonicCounter}`
}

function generateSequentialId(prefix, existingItems = []) {
  const year = new Date().getFullYear()
  const existingIds = new Set(existingItems.map((item) => String(item.id)))
  const pattern = new RegExp(`^${prefix}-${year}-(\\d+)`)
  let maxSeq = 0
  existingItems.forEach((item) => {
    const match = String(item.id).match(pattern)
    if (match) {
      maxSeq = Math.max(maxSeq, Number(match[1]))
    }
  })

  let seq = maxSeq + 1
  let candidate = `${prefix}-${year}-${String(seq).padStart(3, '0')}`
  while (existingIds.has(candidate)) {
    seq += 1
    candidate = `${prefix}-${year}-${String(seq).padStart(3, '0')}`
  }
  return candidate
}

function generateEventId(prefix) {
  const year = new Date().getFullYear()
  return `${prefix}-${year}-${nextShortToken()}`
}

function formatNow() {
  const now = new Date()
  const date = now.toISOString().split('T')[0]
  const time = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  return { now, date, time, stamp: `${date} ${time}` }
}

function normalizeDispatch(dispatch) {
  if (Array.isArray(dispatch.stageHistory) && typeof dispatch.currentStageIndex === 'number') {
    return dispatch
  }
  const initialIndex = dispatch.status === 'resolved' || dispatch.status === 'completed' ? DISPATCH_STAGES.length - 1 : 0
  const stageHistory = DISPATCH_STAGES.map((stage, idx) => ({
    stage,
    completed: idx <= initialIndex,
    timestamp: idx <= initialIndex ? (dispatch.time || 'Recorded') : 'Pending',
    note: idx === 0 ? 'Emergency dispatch record initialized.' : 'Stage pending.',
  }))
  return {
    ...dispatch,
    isSimulated: dispatch.isSimulated ?? true,
    currentStageIndex: initialIndex,
    currentStage: DISPATCH_STAGES[initialIndex],
    status: initialIndex === DISPATCH_STAGES.length - 1 ? 'resolved' : 'active',
    stageHistory,
  }
}

function loadSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (parsed && Array.isArray(parsed.sosDispatches)) {
      parsed.sosDispatches = parsed.sosDispatches.map(normalizeDispatch)
    }
    return parsed
  } catch {
    return null
  }
}

function isLinkedPair(report, incident) {
  if (!report || !incident) return false
  return (
    report.linkedIncidentId === incident.id ||
    incident.linkedReportId === report.id
  )
}

export function RoadWatchProvider({ children }) {
  const saved = loadSavedState()

  const [reports, setReports] = useState(() => saved?.reports || citizenReports)
  const [incidents, setIncidents] = useState(() => saved?.incidents || mapIncidents)
  const [activities, setActivities] = useState(() => saved?.activities || activityTimeline)
  const [alerts, setAlerts] = useState(() => saved?.alerts || liveAlerts)
  const [sosDispatches, setSosDispatches] = useState(() => saved?.sosDispatches || [])
  const [activeSosIncidentId, setActiveSosIncidentId] = useState(
    () => saved?.activeSosIncidentId ?? null
  )
  const [selectedSosFacilityId, setSelectedSosFacilityId] = useState(
    () => saved?.selectedSosFacilityId ?? 1
  )

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          reports,
          incidents,
          activities,
          alerts,
          sosDispatches,
          activeSosIncidentId,
          selectedSosFacilityId,
        })
      )
    } catch {
      // Ignore storage quota errors
    }
  }, [reports, incidents, activities, alerts, sosDispatches, activeSosIncidentId, selectedSosFacilityId])

  const appendActivity = (entry, timestampLabel = 'Just now') => {
    setActivities((prev) => [
      {
        id: generateEventId('ACT'),
        time: timestampLabel,
        ...entry,
      },
      ...prev,
    ].slice(0, 12))
  }

  const appendAlert = (entry, timestampLabel = 'Just now') => {
    setAlerts((prev) => [
      {
        id: generateEventId('ALT'),
        time: timestampLabel,
        ...entry,
      },
      ...prev,
    ].slice(0, 8))
  }

  const addReport = ({
    area,
    issueType = 'Pothole Cluster',
    severity = 'high',
    description,
    contractor = 'RoadTech Solutions',
    reporter = 'Citizen Report',
    lat,
    lng,
    incidentType,
    isSimulated = false,
  }) => {
    const { now, date, time, stamp } = formatNow()
    const reportId = generateSequentialId('REP', reports)
    const incidentId = generateEventId('INC')

    const etaDate = new Date(now.getTime() + (severity === 'critical' ? 2 : 5) * 86400000)
      .toISOString()
      .split('T')[0]

    const fallbackCoord = DEFAULT_COORDS[reports.length % DEFAULT_COORDS.length]
    const resolvedLat = typeof lat === 'number' ? lat : fallbackCoord.lat + ((reports.length % 3) - 1) * 0.006
    const resolvedLng = typeof lng === 'number' ? lng : fallbackCoord.lng + ((reports.length % 3) - 1) * 0.008

    const newReport = {
      id: reportId,
      linkedIncidentId: incidentId,
      area: area.trim(),
      issueType,
      severity,
      dateSubmitted: date,
      contractor,
      status: 'active',
      estimatedResolution: etaDate,
      description: description.trim(),
      demoGenerated: false,
      isSimulated,
      timeline: [
        {
          stage: 'Report Submitted',
          date: stamp,
          desc: `Logged via ${reporter}.`,
          completed: true,
        },
        {
          stage: 'AI Classification',
          date: stamp,
          desc: `AI verified ${issueType} and rated severity as ${severity.toUpperCase()}.`,
          completed: true,
        },
        {
          stage: 'Civic Inspection',
          date: 'Pending',
          desc: 'Queued for field inspector verification.',
          completed: false,
        },
        {
          stage: 'Contractor Assigned',
          date: 'Pending',
          desc: `Pre-assigned to ${contractor}.`,
          completed: false,
        },
        {
          stage: 'Repair in Progress',
          date: 'Pending',
          desc: 'Field crew dispatch & surface restoration.',
          completed: false,
        },
        {
          stage: 'Quality Check & Resolve',
          date: 'Pending',
          desc: 'Post-repair audit & closure.',
          completed: false,
        },
      ],
    }

    const newIncident = {
      id: incidentId,
      linkedReportId: reportId,
      lat: resolvedLat,
      lng: resolvedLng,
      type: incidentType || ISSUE_TO_TYPE[issueType] || 'pothole',
      severity,
      title: `${issueType} - ${area.trim()}`,
      area: area.trim(),
      reportedAt: stamp,
      status: 'active',
      description: description.trim(),
      reporter,
      repairTeam: contractor,
      eta: severity === 'critical' ? '2 hours' : '4 hours',
      demoGenerated: false,
      isSimulated,
    }

    setReports((prev) => [newReport, ...prev])
    setIncidents((prev) => [newIncident, ...prev])
    appendActivity({
      event: `New ${issueType.toLowerCase()} reported (${reportId})`,
      location: area.trim(),
      severity: severity === 'critical' || severity === 'high' ? 'high' : 'info',
      icon: 'AlertCircle',
    })

    if (severity === 'critical' || severity === 'high') {
      appendAlert({
        type: severity === 'critical' ? 'critical' : 'warning',
        message: `${severity.toUpperCase()}: ${issueType} reported at ${area.trim()} (${reportId})`,
        priority: severity === 'critical' ? 1 : 2,
      })
    }

    return newReport
  }

  const advanceReportStage = (reportId) => {
    const targetReport = reports.find((rep) => rep.id === reportId)
    if (!targetReport) return

    const nextIdx = targetReport.timeline.findIndex((step) => !step.completed)
    if (nextIdx === -1) return

    const { stamp } = formatNow()
    const updatedTimeline = targetReport.timeline.map((step, idx) =>
      idx === nextIdx ? { ...step, completed: true, date: stamp } : step
    )
    const allDone = updatedTimeline.every((step) => step.completed)
    const nextStageName = updatedTimeline[nextIdx].stage

    let nextStatus = targetReport.status
    if (allDone) {
      nextStatus = 'completed'
    } else if (
      nextStageName.includes('Repair') ||
      nextStageName.includes('Contractor')
    ) {
      nextStatus = 'repair_in_progress'
    }

    setReports((prev) =>
      prev.map((rep) =>
        rep.id === reportId
          ? { ...rep, status: nextStatus, timeline: updatedTimeline }
          : rep
      )
    )

    setIncidents((prev) =>
      prev.map((inc) =>
        isLinkedPair(targetReport, inc)
          ? {
              ...inc,
              status: nextStatus,
              ...(allDone && inc.sosDispatchId ? { sosStage: 'Resolved' } : {}),
            }
          : inc
      )
    )

    if (allDone) {
      setSosDispatches((prev) =>
        prev.map((d) => {
          const matchesReport =
            d.linkedReportId === targetReport.id ||
            (targetReport.linkedIncidentId && d.incidentId === targetReport.linkedIncidentId)
          if (!matchesReport || d.status === 'resolved') return d
          return {
            ...d,
            currentStageIndex: DISPATCH_STAGES.length - 1,
            currentStage: 'Resolved',
            status: 'resolved',
            updatedAt: stamp,
            stageHistory: d.stageHistory.map((step) =>
              step.completed
                ? step
                : {
                    ...step,
                    completed: true,
                    timestamp: stamp,
                    note: `Closed via linked report ${targetReport.id}.`,
                  }
            ),
          }
        })
      )
    }

    appendActivity({
      event: `${nextStageName} (${targetReport.id})`,
      location: targetReport.area,
      severity: allDone ? 'success' : 'info',
      icon: allDone ? 'CheckCircle' : 'ClipboardCheck',
      demoGenerated: targetReport.demoGenerated === true,
    }, stamp)
  }

  const updateIncidentStatus = (incidentId, nextStatus) => {
    const target = incidents.find((i) => i.id === incidentId)
    if (!target) return

    const { stamp } = formatNow()

    setIncidents((prev) =>
      prev.map((inc) =>
        inc.id === incidentId
          ? {
              ...inc,
              status: nextStatus,
              ...(nextStatus === 'completed' && inc.sosDispatchId ? { sosStage: 'Resolved' } : {}),
            }
          : inc
      )
    )

    setReports((prev) =>
      prev.map((rep) => {
        if (!isLinkedPair(rep, target)) return rep
        const updatedTimeline = rep.timeline.map((step) => {
          if (nextStatus === 'completed' && !step.completed) {
            return { ...step, completed: true, date: stamp }
          }
          if (
            nextStatus === 'repair_in_progress' &&
            !step.completed &&
            (step.stage.includes('Inspection') ||
              step.stage.includes('Contractor') ||
              step.stage.includes('Repair'))
          ) {
            return { ...step, completed: true, date: stamp }
          }
          return step
        })
        return {
          ...rep,
          status: nextStatus,
          ...(nextStatus === 'completed' && rep.sosDispatchId ? { sosStage: 'Resolved' } : {}),
          timeline: updatedTimeline,
        }
      })
    )

    if (nextStatus === 'completed') {
      setSosDispatches((prev) =>
        prev.map((d) => {
          if (d.incidentId !== incidentId || d.status === 'resolved') return d
          return {
            ...d,
            currentStageIndex: DISPATCH_STAGES.length - 1,
            currentStage: 'Resolved',
            status: 'resolved',
            updatedAt: stamp,
            stageHistory: d.stageHistory.map((step) =>
              step.completed
                ? step
                : {
                    ...step,
                    completed: true,
                    timestamp: stamp,
                    note: `Closed via incident ${incidentId} completion.`,
                  }
            ),
          }
        })
      )
    }

    appendActivity({
      event: `Incident status updated to ${nextStatus.replace(/_/g, ' ')}`,
      location: target.title,
      severity: nextStatus === 'completed' ? 'success' : 'info',
      icon: nextStatus === 'completed' ? 'CheckCircle' : 'Truck',
      demoGenerated: target.demoGenerated === true,
    }, stamp)
  }

  const selectSosIncident = (incidentId) => {
    setActiveSosIncidentId(incidentId)
  }

  const escalateIncidentToSos = (incidentOrId) => {
    const targetId = typeof incidentOrId === 'object' ? incidentOrId?.id : incidentOrId
    const target = incidents.find((i) => i.id === targetId) || (typeof incidentOrId === 'object' ? incidentOrId : null)
    if (!target) return null

    setActiveSosIncidentId(target.id)

    if (target.status !== 'completed') {
      setIncidents((prev) =>
        prev.map((inc) =>
          inc.id === target.id
            ? { ...inc, status: 'escalated', sosStage: inc.sosStage || 'Escalated to RoadSoS' }
            : inc
        )
      )
      setReports((prev) =>
        prev.map((rep) =>
          isLinkedPair(rep, target) && rep.status !== 'completed'
            ? { ...rep, status: 'escalated', sosStage: rep.sosStage || 'Escalated to RoadSoS' }
            : rep
        )
      )
    }

    appendActivity({
      event: `Escalated to RoadSoS (${target.id})`,
      location: target.area || target.title,
      severity: 'high',
      icon: 'AlertTriangle',
      demoGenerated: target.demoGenerated === true,
    })

    appendAlert({
      type: 'critical',
      message: `ESCALATED TO ROADSOS: ${target.title} (${target.severity.toUpperCase()})`,
      priority: 1,
      demoGenerated: target.demoGenerated === true,
    })

    return target
  }

  const triggerSosDispatch = ({
    title,
    desc,
    actionType = 'ambulance',
    facilityId = null,
    facilityName,
    number,
    incidentId,
    isSimulated = true,
  }) => {
    const { time, stamp } = formatNow()
    const targetIncident =
      incidents.find((i) => i.id === (incidentId ?? activeSosIncidentId)) || null

    if (targetIncident) {
      const existingActive = sosDispatches.find(
        (d) => d.incidentId === targetIncident.id && d.status !== 'resolved'
      )
      if (existingActive) {
        setActiveSosIncidentId(targetIncident.id)
        return { duplicate: true, dispatch: existingActive }
      }
    }

    const dispatchId = generateSequentialId('SOS', sosDispatches)
    const stageHistory = DISPATCH_STAGES.map((stage, idx) => ({
      stage,
      completed: idx === 0,
      timestamp: idx === 0 ? stamp : 'Pending',
      note:
        idx === 0
          ? `${title} initiated${targetIncident ? ` for ${targetIncident.title}` : ''}.`
          : 'Awaiting stage progression.',
    }))

    const dispatch = {
      id: dispatchId,
      title,
      actionType,
      desc,
      isSimulated,
      demoGenerated: false,
      incidentId: targetIncident?.id ?? null,
      linkedReportId: targetIncident?.linkedReportId ?? null,
      incidentTitle: targetIncident?.title || 'Unlinked Emergency Dispatch',
      location: targetIncident?.area || targetIncident?.title || 'Location not attached',
      lat: targetIncident?.lat ?? null,
      lng: targetIncident?.lng ?? null,
      severity: targetIncident?.severity || 'critical',
      hazardType: targetIncident?.type || 'traffic_hazard',
      facilityId,
      facilityName: facilityName || 'Simulated Dispatch Hub',
      number: number || '112 (Simulated)',
      time,
      createdAt: stamp,
      updatedAt: stamp,
      currentStageIndex: 0,
      currentStage: DISPATCH_STAGES[0],
      status: 'active',
      stageHistory,
    }

    setSosDispatches((prev) => [dispatch, ...prev])

    if (targetIncident) {
      setActiveSosIncidentId(targetIncident.id)
      setIncidents((prev) =>
        prev.map((inc) =>
          inc.id === targetIncident.id
            ? {
                ...inc,
                status: inc.status === 'completed' ? 'completed' : 'escalated',
                sosDispatchId: dispatchId,
                sosStage: DISPATCH_STAGES[0],
              }
            : inc
        )
      )
      setReports((prev) =>
        prev.map((rep) =>
          isLinkedPair(rep, targetIncident)
            ? {
                ...rep,
                status: rep.status === 'completed' ? 'completed' : 'escalated',
                sosDispatchId: dispatchId,
                sosStage: DISPATCH_STAGES[0],
              }
            : rep
        )
      )
    }

    appendActivity({
      event: `SOS Dispatch ${dispatchId}: ${title} (${DISPATCH_STAGES[0]})`,
      location: targetIncident?.area || dispatch.facilityName,
      severity: 'high',
      icon: 'Navigation',
    }, stamp)

    appendAlert({
      type: 'critical',
      message: `${isSimulated ? '[SIMULATED] ' : ''}SOS Active (${dispatchId}): ${title} — ${targetIncident ? targetIncident.title : dispatch.facilityName}`,
      priority: 1,
    }, stamp)

    return { duplicate: false, dispatch }
  }

  const advanceSosStage = (dispatchId, customNote = '') => {
    const targetDispatch = sosDispatches.find((d) => d.id === dispatchId)
    if (!targetDispatch || targetDispatch.status === 'resolved') return targetDispatch

    const nextIdx = targetDispatch.currentStageIndex + 1
    if (nextIdx >= DISPATCH_STAGES.length) return targetDispatch

    const { stamp } = formatNow()
    const nextStage = DISPATCH_STAGES[nextIdx]
    const isResolved = nextIdx === DISPATCH_STAGES.length - 1
    const nextLinkedStatus = isResolved
      ? 'completed'
      : nextIdx >= 2
      ? 'dispatched'
      : 'escalated'

    const updatedHistory = targetDispatch.stageHistory.map((item, idx) =>
      idx === nextIdx
        ? {
            ...item,
            completed: true,
            timestamp: stamp,
            note: customNote || `${nextStage} confirmed in RoadSoS workflow.`,
          }
        : item
    )

    const updatedDispatch = {
      ...targetDispatch,
      currentStageIndex: nextIdx,
      currentStage: nextStage,
      status: isResolved ? 'resolved' : 'active',
      updatedAt: stamp,
      stageHistory: updatedHistory,
    }

    setSosDispatches((prev) =>
      prev.map((d) => (d.id === dispatchId ? updatedDispatch : d))
    )

    if (targetDispatch.incidentId) {
      const linkedIncident = incidents.find((i) => i.id === targetDispatch.incidentId)
      setIncidents((prev) =>
        prev.map((inc) =>
          inc.id === targetDispatch.incidentId
            ? {
                ...inc,
                status: nextLinkedStatus,
                sosDispatchId: dispatchId,
                sosStage: nextStage,
              }
            : inc
        )
      )

      setReports((prev) =>
        prev.map((rep) => {
          const matches =
            rep.id === targetDispatch.linkedReportId ||
            (linkedIncident && isLinkedPair(rep, linkedIncident)) ||
            rep.linkedIncidentId === targetDispatch.incidentId
          if (!matches) return rep

          const updatedTimeline = isResolved
            ? rep.timeline.map((step) =>
                step.completed
                  ? step
                  : {
                      ...step,
                      completed: true,
                      date: stamp,
                      desc: `${step.desc} (Closed via ${dispatchId})`,
                    }
              )
            : rep.timeline

          return {
            ...rep,
            status: nextLinkedStatus,
            sosDispatchId: dispatchId,
            sosStage: nextStage,
            timeline: updatedTimeline,
          }
        })
      )
    }

    appendActivity({
      event: `${dispatchId} → ${nextStage}`,
      location: targetDispatch.location,
      severity: isResolved ? 'success' : 'info',
      icon: isResolved ? 'CheckCircle' : 'Truck',
      demoGenerated: targetDispatch.demoGenerated === true,
    }, stamp)

    if (isResolved) {
      appendAlert({
        type: 'info',
        message: `SOS Resolved (${dispatchId}): ${targetDispatch.incidentTitle} closed.`,
        priority: 3,
        demoGenerated: targetDispatch.demoGenerated === true,
      }, stamp)
    }

    return updatedDispatch
  }

  const clearSosDispatch = (id) => {
    setSosDispatches((prev) => prev.filter((d) => d.id !== id))
  }

  const simulateEmergencyScenario = () => {
    const existingSim = sosDispatches.find(
      (d) => d.demoGenerated && d.status !== 'resolved'
    )
    if (existingSim) {
      if (existingSim.incidentId) {
        setActiveSosIncidentId(existingSim.incidentId)
      }
      return { duplicate: true, dispatch: existingSim }
    }

    const { stamp, time } = formatNow()
    const reportId = generateSequentialId('REP', reports)
    const incidentId = generateEventId('INC')
    const dispatchId = generateSequentialId('SOS', sosDispatches)

    const simArea = 'Silk Board Flyover Ramp (Simulated Demo Zone)'
    const simLat = 12.9177
    const simLng = 77.6238
    const simTitle = 'Simulated Collision & Road Blockage - Silk Board'
    const simDesc =
      'DEMO SIMULATION: Multi-vehicle impact reported near Silk Board ramp. Two lanes blocked; simulated trauma & traffic response workflow active.'

    const simReport = {
      id: reportId,
      linkedIncidentId: incidentId,
      area: simArea,
      issueType: 'Road Accident',
      severity: 'critical',
      dateSubmitted: stamp.split(' ')[0],
      contractor: 'Emergency Response Demo',
      status: 'escalated',
      sosDispatchId: dispatchId,
      sosStage: DISPATCH_STAGES[0],
      estimatedResolution: stamp.split(' ')[0],
      description: simDesc,
      demoGenerated: true,
      isSimulated: true,
      timeline: [
        {
          stage: 'Report Submitted',
          date: stamp,
          desc: 'Simulated emergency scenario triggered from RoadSoS.',
          completed: true,
        },
        {
          stage: 'AI Classification',
          date: stamp,
          desc: 'Simulated severity classified as CRITICAL (Road Accident).',
          completed: true,
        },
        {
          stage: 'Civic Inspection',
          date: 'Pending',
          desc: 'Awaiting emergency scene clearance.',
          completed: false,
        },
        {
          stage: 'Contractor Assigned',
          date: 'Pending',
          desc: 'Road clearance unit standby.',
          completed: false,
        },
        {
          stage: 'Repair in Progress',
          date: 'Pending',
          desc: 'Debris & barrier restoration.',
          completed: false,
        },
        {
          stage: 'Quality Check & Resolve',
          date: 'Pending',
          desc: 'Final corridor safety audit.',
          completed: false,
        },
      ],
    }

    const simIncident = {
      id: incidentId,
      linkedReportId: reportId,
      lat: simLat,
      lng: simLng,
      type: 'road_accident',
      severity: 'critical',
      title: simTitle,
      area: simArea,
      reportedAt: stamp,
      status: 'escalated',
      sosDispatchId: dispatchId,
      sosStage: DISPATCH_STAGES[0],
      description: simDesc,
      reporter: 'RoadSoS Demo Simulator',
      repairTeam: 'Simulated Emergency Unit',
      eta: 'Simulated',
      demoGenerated: true,
      isSimulated: true,
    }

    const simDispatch = {
      id: dispatchId,
      title: 'Emergency Simulation: Silk Board Crash',
      actionType: 'simulation',
      desc: simDesc,
      demoGenerated: true,
      isSimulated: true,
      incidentId,
      linkedReportId: reportId,
      incidentTitle: simTitle,
      location: simArea,
      lat: simLat,
      lng: simLng,
      severity: 'critical',
      hazardType: 'road_accident',
      facilityId: 2,
      facilityName: "St. John's Medical College Hospital (Simulated)",
      number: '108 / 112 (Simulated)',
      time,
      createdAt: stamp,
      updatedAt: stamp,
      currentStageIndex: 0,
      currentStage: DISPATCH_STAGES[0],
      status: 'active',
      stageHistory: DISPATCH_STAGES.map((stage, idx) => ({
        stage,
        completed: idx === 0,
        timestamp: idx === 0 ? stamp : 'Pending',
        note:
          idx === 0
            ? 'Simulated crash scenario initiated for RoadSoS walkthrough.'
            : 'Use demo controls to advance to next stage.',
      })),
    }

    setReports((prev) => [simReport, ...prev])
    setIncidents((prev) => [simIncident, ...prev])
    setSosDispatches((prev) => [simDispatch, ...prev])
    setActiveSosIncidentId(incidentId)
    setSelectedSosFacilityId(2)

    appendActivity({
      event: `Demo Simulation Started (${dispatchId})`,
      location: simArea,
      severity: 'high',
      icon: 'AlertCircle',
      demoGenerated: true,
    }, stamp)

    appendAlert({
      type: 'critical',
      message: `[SIMULATED DEMO] ${simTitle} (${dispatchId})`,
      priority: 1,
      demoGenerated: true,
    }, stamp)

    return { duplicate: false, report: simReport, incident: simIncident, dispatch: simDispatch }
  }

  const resetDemoData = () => {
    const seedReportIds = new Set(citizenReports.map((r) => r.id))
    const seedIncidentIds = new Set(mapIncidents.map((i) => i.id))
    const seedActivityIds = new Set(activityTimeline.map((a) => a.id))
    const seedAlertIds = new Set(liveAlerts.map((a) => a.id))

    const userReports = reports.filter(
      (r) => !r.demoGenerated && !seedReportIds.has(r.id)
    )
    const userIncidents = incidents.filter(
      (i) => !i.demoGenerated && !seedIncidentIds.has(i.id)
    )
    const userIncidentIds = new Set(userIncidents.map((i) => i.id))

    // Preserve every genuine dispatch, including dispatches linked to seed incidents.
    // Reset only records explicitly created by the demo simulator.
    const remainingDispatches = sosDispatches.filter(
      (d) => d.demoGenerated !== true
    )
    // Backward compatibility: older demo runs were saved before the
    // demoGenerated marker was added to every activity and alert.
    // Match only the simulator's explicit Silk Board demo signature so
    // unmarked genuine user activity/alerts are preserved.
    const isLegacyDemoActivity = (activity) =>
      activity.location === 'Silk Board Flyover Ramp (Simulated Demo Zone)' &&
      (/^SOS-\\d{4}-\\d+\\s→\\s/.test(activity.event || '') ||
        /^Demo Simulation Started \\(SOS-\\d{4}-\\d+\\)$/.test(activity.event || ''))

    const isLegacyDemoAlert = (alert) =>
      /SOS-\\d{4}-\\d+/.test(alert.message || '') &&
      (alert.message || '').includes('Simulated Collision & Road Blockage - Silk Board')

    const userActivities = activities.filter(
      (a) =>
        !a.demoGenerated &&
        !seedActivityIds.has(a.id) &&
        !isLegacyDemoActivity(a)
    )
    const userAlerts = alerts.filter(
      (a) =>
        !a.demoGenerated &&
        !seedAlertIds.has(a.id) &&
        !isLegacyDemoAlert(a)
    )

    const nextReports = [...userReports, ...citizenReports]
    const nextIncidents = [...userIncidents, ...mapIncidents]

    const activeIncStillExists =
      activeSosIncidentId && userIncidentIds.has(activeSosIncidentId)

    setReports(nextReports)
    setIncidents(nextIncidents)
    setActivities([...userActivities, ...activityTimeline].slice(0, 12))
    setAlerts([...userAlerts, ...liveAlerts].slice(0, 8))
    setSosDispatches(remainingDispatches)
    setActiveSosIncidentId(activeIncStillExists ? activeSosIncidentId : null)
    setSelectedSosFacilityId(1)
  }

  return (
    <RoadWatchContext.Provider
      value={{
        reports,
        incidents,
        activities,
        alerts,
        sosDispatches,
        activeSosIncidentId,
        selectedSosFacilityId,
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
