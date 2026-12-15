export const DISPATCH_STAGES = [
  'SOS Triggered',
  'Triage',
  'Responder Assigned',
  'En Route',
  'On Scene',
  'Hospital Handover',
  'Resolved',
]

export const DASHBOARD_ACTIVITY_LIMIT = 12
export const DASHBOARD_ALERT_LIMIT = 8

export const ISSUE_TO_TYPE = {
  'Pothole Cluster': 'pothole',
  Pothole: 'pothole',
  'Surface Damage': 'surface_damage',
  'Surface Crack': 'surface_damage',
  Waterlogging: 'waterlogging',
  'Traffic Hazard': 'traffic_hazard',
  'Road Accident': 'road_accident',
}

export const DEFAULT_COORDS = [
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

export function generateSequentialId(prefix, existingItems = [], referenceYear = new Date().getFullYear()) {
  const year = referenceYear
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

export function generateEventId(prefix, referenceYear = new Date().getFullYear()) {
  return `${prefix}-${referenceYear}-${nextShortToken()}`
}

export function formatNow(now = new Date()) {
  const date = now.toISOString().split('T')[0]
  const time = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  return { now, date, time, stamp: `${date} ${time}` }
}

export function normalizeDispatch(dispatch) {
  if (Array.isArray(dispatch.stageHistory) && typeof dispatch.currentStageIndex === 'number') {
    return dispatch
  }
  const initialIndex =
    dispatch.status === 'resolved' || dispatch.status === 'completed'
      ? DISPATCH_STAGES.length - 1
      : 0
  const stageHistory = DISPATCH_STAGES.map((stage, idx) => ({
    stage,
    completed: idx <= initialIndex,
    timestamp: idx <= initialIndex ? dispatch.time || 'Recorded' : 'Pending',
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

export function isLinkedPair(report, incident) {
  if (!report || !incident) return false
  return (
    idsMatch(report.linkedIncidentId, incident.id) ||
    idsMatch(incident.linkedReportId, report.id)
  )
}

export function normalizeId(id) {
  if (id === null || id === undefined) return null
  const normalized = String(id).trim()
  return normalized.length > 0 ? normalized : null
}

export function idsMatch(a, b) {
  const normA = normalizeId(a)
  const normB = normalizeId(b)
  return normA !== null && normB !== null && normA === normB
}

function closeLinkedSosDispatches(sosDispatches, shouldClose, stamp, closureNote) {
  return sosDispatches.map((d) => {
    if (!shouldClose(d) || d.status === 'resolved') return d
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
              note: closureNote,
            }
      ),
    }
  })
}

export function getVisibleActivities(activities = [], limit = DASHBOARD_ACTIVITY_LIMIT) {
  return Array.isArray(activities) ? activities.slice(0, limit) : []
}

export function getVisibleAlerts(alerts = [], limit = DASHBOARD_ALERT_LIMIT) {
  return Array.isArray(alerts) ? alerts.slice(0, limit) : []
}

export function prependActivity(activities = [], entry, timestampLabel = 'Just now') {
  return [
    {
      id: generateEventId('ACT'),
      time: timestampLabel,
      ...entry,
    },
    ...activities,
  ]
}

export function prependAlert(alerts = [], entry, timestampLabel = 'Just now') {
  return [
    {
      id: generateEventId('ALT'),
      time: timestampLabel,
      ...entry,
    },
    ...alerts,
  ]
}

// Backward compatibility: older demo runs were saved before the
// demoGenerated marker was added to every activity and alert.
// Match only the simulator's explicit Silk Board demo signature so
// unmarked genuine user activity/alerts are preserved.
export function isLegacyDemoActivity(activity) {
  return (
    activity?.location === 'Silk Board Flyover Ramp (Simulated Demo Zone)' &&
    (/^SOS-\d{4}-\d+\s→\s/.test(activity?.event || '') ||
      /^Demo Simulation Started \(SOS-\d{4}-\d+\)$/.test(activity?.event || ''))
  )
}

export function isLegacyDemoAlert(alert) {
  return (
    /SOS-\d{4}-\d+/.test(alert?.message || '') &&
    (alert?.message || '').includes('Simulated Collision & Road Blockage - Silk Board')
  )
}

export function createReportAndIncidentState(
  state,
  {
    area,
    issueType = 'Pothole Cluster',
    severity = 'high',
    description,
    contractor = 'RoadTech Solutions',
    reporter = 'Citizen Report',
    lat,
    lng,
    incidentType,
    incidentId: providedIncidentId = null,
    backendIncidentId = null,
    backendPriority = null,
    demoGenerated = false,
    isSimulated = false,
  }
) {
  const { now, date, stamp } = formatNow()
  const reportId = generateSequentialId('REP', state.reports)
  const incidentId = providedIncidentId ? String(providedIncidentId) : generateEventId('INC')

  const etaDate = new Date(now.getTime() + (severity === 'critical' ? 2 : 5) * 86400000)
    .toISOString()
    .split('T')[0]

  const fallbackCoord = DEFAULT_COORDS[state.reports.length % DEFAULT_COORDS.length]
  const resolvedLat =
    typeof lat === 'number'
      ? lat
      : fallbackCoord.lat + ((state.reports.length % 3) - 1) * 0.006
  const resolvedLng =
    typeof lng === 'number'
      ? lng
      : fallbackCoord.lng + ((state.reports.length % 3) - 1) * 0.008

  const newReport = {
    id: reportId,
    linkedIncidentId: incidentId,
    backendIncidentId: backendIncidentId || (providedIncidentId ? incidentId : null),
    priority: backendPriority || null,
    area: area.trim(),
    issueType,
    severity,
    dateSubmitted: date,
    contractor,
    status: 'active',
    estimatedResolution: etaDate,
    description: description.trim(),
    demoGenerated: Boolean(demoGenerated),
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
    backendIncidentId: backendIncidentId || (providedIncidentId ? incidentId : null),
    priority: backendPriority || null,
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
    demoGenerated: Boolean(demoGenerated),
    isSimulated,
  }

  let nextActivities = prependActivity(state.activities, {
    event: `New ${issueType.toLowerCase()} reported (${reportId})`,
    location: area.trim(),
    severity: severity === 'critical' || severity === 'high' ? 'high' : 'info',
    icon: 'AlertCircle',
  })

  let nextAlerts = state.alerts
  if (severity === 'critical' || severity === 'high') {
    nextAlerts = prependAlert(state.alerts, {
      type: severity === 'critical' ? 'critical' : 'warning',
      message: `${severity.toUpperCase()}: ${issueType} reported at ${area.trim()} (${reportId})`,
      priority: severity === 'critical' ? 1 : 2,
    })
  }

  return {
    report: newReport,
    state: {
      ...state,
      reports: [newReport, ...state.reports],
      incidents: [newIncident, ...state.incidents],
      activities: nextActivities,
      alerts: nextAlerts,
    },
  }
}

export function advanceReportStageState(state, reportId) {
  const targetReport = state.reports.find((rep) => rep.id === reportId)
  if (!targetReport) return state

  const nextIdx = targetReport.timeline.findIndex((step) => !step.completed)
  if (nextIdx === -1) return state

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

  const nextReports = state.reports.map((rep) =>
    rep.id === reportId
      ? { ...rep, status: nextStatus, timeline: updatedTimeline }
      : rep
  )

  const nextIncidents = state.incidents.map((inc) =>
    isLinkedPair(targetReport, inc)
      ? {
          ...inc,
          status: nextStatus,
          ...(allDone && inc.sosDispatchId ? { sosStage: 'Resolved' } : {}),
        }
      : inc
  )

  const nextDispatches = allDone
    ? closeLinkedSosDispatches(
        state.sosDispatches,
        (d) =>
          idsMatch(d.linkedReportId, targetReport.id) ||
          idsMatch(d.incidentId, targetReport.linkedIncidentId),
        stamp,
        `Closed via linked report ${targetReport.id}.`
      )
    : state.sosDispatches

  const nextActivities = prependActivity(
    state.activities,
    {
      event: `${nextStageName} (${targetReport.id})`,
      location: targetReport.area,
      severity: allDone ? 'success' : 'info',
      icon: allDone ? 'CheckCircle' : 'ClipboardCheck',
      demoGenerated: targetReport.demoGenerated === true,
    },
    stamp
  )

  return {
    ...state,
    reports: nextReports,
    incidents: nextIncidents,
    sosDispatches: nextDispatches,
    activities: nextActivities,
  }
}

export function updateIncidentStatusState(state, incidentId, nextStatus) {
  const target = state.incidents.find((i) => idsMatch(i.id, incidentId))
  if (!target) return state

  const { stamp } = formatNow()

  const nextIncidents = state.incidents.map((inc) =>
    idsMatch(inc.id, incidentId)
      ? {
          ...inc,
          status: nextStatus,
          ...(nextStatus === 'completed' && inc.sosDispatchId ? { sosStage: 'Resolved' } : {}),
        }
      : inc
  )

  const nextReports = state.reports.map((rep) => {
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

  const nextDispatches =
    nextStatus === 'completed'
      ? closeLinkedSosDispatches(
          state.sosDispatches,
          (d) => idsMatch(d.incidentId, target.id),
          stamp,
          `Closed via incident ${target.id} completion.`
        )
      : state.sosDispatches

  const nextActivities = prependActivity(
    state.activities,
    {
      event: `Incident status updated to ${nextStatus.replace(/_/g, ' ')}`,
      location: target.title,
      severity: nextStatus === 'completed' ? 'success' : 'info',
      icon: nextStatus === 'completed' ? 'CheckCircle' : 'Truck',
      demoGenerated: target.demoGenerated === true,
    },
    stamp
  )

  return {
    ...state,
    incidents: nextIncidents,
    reports: nextReports,
    sosDispatches: nextDispatches,
    activities: nextActivities,
  }
}

export function escalateIncidentToSosState(state, incidentOrId) {
  const targetId = typeof incidentOrId === 'object' ? incidentOrId?.id : incidentOrId
  const target =
    state.incidents.find((i) => idsMatch(i.id, targetId)) ||
    (typeof incidentOrId === 'object' ? incidentOrId : null)
  if (!target) {
    return { incident: null, state }
  }

  let nextIncidents = state.incidents
  let nextReports = state.reports

  if (target.status !== 'completed') {
    nextIncidents = state.incidents.map((inc) =>
      idsMatch(inc.id, target.id)
        ? { ...inc, status: 'escalated', sosStage: inc.sosStage || 'Escalated to RoadSoS' }
        : inc
    )
    nextReports = state.reports.map((rep) =>
      isLinkedPair(rep, target) && rep.status !== 'completed'
        ? { ...rep, status: 'escalated', sosStage: rep.sosStage || 'Escalated to RoadSoS' }
        : rep
    )
  }

  const nextActivities = prependActivity(state.activities, {
    event: `Escalated to RoadSoS (${target.id})`,
    location: target.area || target.title,
    severity: 'high',
    icon: 'AlertTriangle',
    demoGenerated: target.demoGenerated === true,
  })

  const nextAlerts = prependAlert(state.alerts, {
    type: 'critical',
    message: `ESCALATED TO ROADSOS: ${target.title} (${target.severity.toUpperCase()})`,
    priority: 1,
    demoGenerated: target.demoGenerated === true,
  })

  return {
    incident: target,
    state: {
      ...state,
      activeSosIncidentId: target.id,
      incidents: nextIncidents,
      reports: nextReports,
      activities: nextActivities,
      alerts: nextAlerts,
    },
  }
}

export function triggerSosDispatchState(
  state,
  {
    title,
    desc,
    actionType = 'ambulance',
    facilityId = null,
    facilityName,
    number,
    incidentId,
    isSimulated = true,
  }
) {
  const { time, stamp } = formatNow()
  const requestedIncidentId = incidentId ?? state.activeSosIncidentId
  const targetIncident =
    state.incidents.find((i) => idsMatch(i.id, requestedIncidentId)) || null

  if (targetIncident) {
    const existingActive = state.sosDispatches.find(
      (d) => idsMatch(d.incidentId, targetIncident.id) && d.status !== 'resolved'
    )
    if (existingActive) {
      return {
        duplicate: true,
        dispatch: existingActive,
        state: {
          ...state,
          activeSosIncidentId: targetIncident.id,
        },
      }
    }
  }

  const dispatchId = generateSequentialId('SOS', state.sosDispatches)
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

  let nextActiveId = state.activeSosIncidentId
  let nextIncidents = state.incidents
  let nextReports = state.reports

  if (targetIncident) {
    nextActiveId = targetIncident.id
    nextIncidents = state.incidents.map((inc) =>
      idsMatch(inc.id, targetIncident.id)
        ? {
            ...inc,
            status: inc.status === 'completed' ? 'completed' : 'escalated',
            sosDispatchId: dispatchId,
            sosStage: DISPATCH_STAGES[0],
          }
        : inc
    )
    nextReports = state.reports.map((rep) =>
      isLinkedPair(rep, targetIncident)
        ? {
            ...rep,
            status: rep.status === 'completed' ? 'completed' : 'escalated',
            sosDispatchId: dispatchId,
            sosStage: DISPATCH_STAGES[0],
          }
        : rep
    )
  }

  const nextActivities = prependActivity(
    state.activities,
    {
      event: `SOS Dispatch ${dispatchId}: ${title} (${DISPATCH_STAGES[0]})`,
      location: targetIncident?.area || dispatch.facilityName,
      severity: 'high',
      icon: 'Navigation',
    },
    stamp
  )

  const nextAlerts = prependAlert(
    state.alerts,
    {
      type: 'critical',
      message: `${isSimulated ? '[SIMULATED] ' : ''}SOS Active (${dispatchId}): ${title} — ${targetIncident ? targetIncident.title : dispatch.facilityName}`,
      priority: 1,
    },
    stamp
  )

  return {
    duplicate: false,
    dispatch,
    state: {
      ...state,
      sosDispatches: [dispatch, ...state.sosDispatches],
      activeSosIncidentId: nextActiveId,
      incidents: nextIncidents,
      reports: nextReports,
      activities: nextActivities,
      alerts: nextAlerts,
    },
  }
}

export function advanceSosStageState(state, dispatchId, customNote = '') {
  const targetDispatch = state.sosDispatches.find((d) => d.id === dispatchId)
  if (!targetDispatch || targetDispatch.status === 'resolved') {
    return { dispatch: targetDispatch, state }
  }

  const nextIdx = targetDispatch.currentStageIndex + 1
  if (nextIdx >= DISPATCH_STAGES.length) {
    return { dispatch: targetDispatch, state }
  }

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

  const nextDispatches = state.sosDispatches.map((d) =>
    d.id === dispatchId ? updatedDispatch : d
  )

  let nextIncidents = state.incidents
  let nextReports = state.reports

  if (targetDispatch.incidentId !== null && targetDispatch.incidentId !== undefined) {
    const linkedIncident = state.incidents.find((i) => idsMatch(i.id, targetDispatch.incidentId))
    nextIncidents = state.incidents.map((inc) =>
      idsMatch(inc.id, targetDispatch.incidentId)
        ? {
            ...inc,
            status: nextLinkedStatus,
            sosDispatchId: dispatchId,
            sosStage: nextStage,
          }
        : inc
    )

    nextReports = state.reports.map((rep) => {
      const matches =
        idsMatch(rep.id, targetDispatch.linkedReportId) ||
        (linkedIncident && isLinkedPair(rep, linkedIncident)) ||
        idsMatch(rep.linkedIncidentId, targetDispatch.incidentId)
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
  }

  const nextActivities = prependActivity(
    state.activities,
    {
      event: `${dispatchId} → ${nextStage}`,
      location: targetDispatch.location,
      severity: isResolved ? 'success' : 'info',
      icon: isResolved ? 'CheckCircle' : 'Truck',
      demoGenerated: targetDispatch.demoGenerated === true,
    },
    stamp
  )

  const nextAlerts = isResolved
    ? prependAlert(
        state.alerts,
        {
          type: 'info',
          message: `SOS Resolved (${dispatchId}): ${targetDispatch.incidentTitle} closed.`,
          priority: 3,
          demoGenerated: targetDispatch.demoGenerated === true,
        },
        stamp
      )
    : state.alerts

  return {
    dispatch: updatedDispatch,
    state: {
      ...state,
      sosDispatches: nextDispatches,
      incidents: nextIncidents,
      reports: nextReports,
      activities: nextActivities,
      alerts: nextAlerts,
    },
  }
}

export function simulateEmergencyScenarioState(state) {
  const existingSim = state.sosDispatches.find(
    (d) => d.demoGenerated && d.status !== 'resolved'
  )
  if (existingSim) {
    return {
      duplicate: true,
      dispatch: existingSim,
      state: existingSim.incidentId
        ? { ...state, activeSosIncidentId: existingSim.incidentId }
        : state,
    }
  }

  const { stamp, time } = formatNow()
  const reportId = generateSequentialId('REP', state.reports)
  const incidentId = generateEventId('INC')
  const dispatchId = generateSequentialId('SOS', state.sosDispatches)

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

  const nextActivities = prependActivity(
    state.activities,
    {
      event: `Demo Simulation Started (${dispatchId})`,
      location: simArea,
      severity: 'high',
      icon: 'AlertCircle',
      demoGenerated: true,
    },
    stamp
  )

  const nextAlerts = prependAlert(
    state.alerts,
    {
      type: 'critical',
      message: `[SIMULATED DEMO] ${simTitle} (${dispatchId})`,
      priority: 1,
      demoGenerated: true,
    },
    stamp
  )

  return {
    duplicate: false,
    report: simReport,
    incident: simIncident,
    dispatch: simDispatch,
    state: {
      ...state,
      reports: [simReport, ...state.reports],
      incidents: [simIncident, ...state.incidents],
      sosDispatches: [simDispatch, ...state.sosDispatches],
      activeSosIncidentId: incidentId,
      selectedSosFacilityId: 2,
      activities: nextActivities,
      alerts: nextAlerts,
    },
  }
}

export function resetDemoDataState(
  state,
  { citizenReports = [], mapIncidents = [], activityTimeline = [], liveAlerts = [] } = {}
) {
  const seedReportIds = new Set(citizenReports.map((r) => normalizeId(r.id)).filter(Boolean))
  const seedIncidentIds = new Set(mapIncidents.map((i) => normalizeId(i.id)).filter(Boolean))
  const seedActivityIds = new Set(activityTimeline.map((a) => a.id))
  const seedAlertIds = new Set(liveAlerts.map((a) => a.id))

  const userReports = state.reports.filter(
    (r) => r.demoGenerated !== true && !seedReportIds.has(normalizeId(r.id))
  )
  const userIncidents = state.incidents.filter(
    (i) => i.demoGenerated !== true && !seedIncidentIds.has(normalizeId(i.id))
  )
  const userIncidentIds = new Set(userIncidents.map((i) => normalizeId(i.id)).filter(Boolean))

  // Preserve every genuine dispatch, including dispatches linked to seed incidents.
  // Reset only records explicitly marked demoGenerated === true.
  const remainingDispatches = state.sosDispatches.filter(
    (d) => d.demoGenerated !== true
  )

  const userActivities = state.activities.filter(
    (a) =>
      a.demoGenerated !== true &&
      !seedActivityIds.has(a.id) &&
      !isLegacyDemoActivity(a)
  )
  const userAlerts = state.alerts.filter(
    (a) =>
      a.demoGenerated !== true &&
      !seedAlertIds.has(a.id) &&
      !isLegacyDemoAlert(a)
  )

  const nextReports = [...userReports, ...citizenReports]
  const nextIncidents = [...userIncidents, ...mapIncidents]

  const activeNormId = normalizeId(state.activeSosIncidentId)
  const activeIncStillExists = Boolean(activeNormId && userIncidentIds.has(activeNormId))

  return {
    ...state,
    reports: nextReports,
    incidents: nextIncidents,
    activities: [...userActivities, ...activityTimeline],
    alerts: [...userAlerts, ...liveAlerts],
    sosDispatches: remainingDispatches,
    activeSosIncidentId: activeIncStillExists ? state.activeSosIncidentId : null,
    selectedSosFacilityId: 1,
  }
}

export function syncBackendDispatchState(state, { incidentId, dispatch }) {
  if (!dispatch || (!incidentId && !dispatch.incident_id)) {
    return state
  }
  const targetId = incidentId ?? dispatch.incident_id
  const stage = dispatch.current_stage || DISPATCH_STAGES[0]
  const stageIdx =
    typeof dispatch.current_stage_index === 'number'
      ? dispatch.current_stage_index
      : DISPATCH_STAGES.indexOf(stage)
  const isResolved = stage === 'Resolved' || dispatch.status === 'resolved'
  const incidentStatus = isResolved
    ? 'resolved'
    : stageIdx >= 2
    ? 'dispatched'
    : 'escalated'
  const reportStatus = isResolved
    ? 'completed'
    : stageIdx >= 2
    ? 'dispatched'
    : 'escalated'
  const events = Array.isArray(dispatch.events) ? dispatch.events : []

  const nextIncidents = state.incidents.map((inc) =>
    idsMatch(inc.id, targetId) || idsMatch(inc.backendIncidentId, targetId)
      ? {
          ...inc,
          backendIncidentId: dispatch.incident_id,
          status: incidentStatus,
          sosDispatchId: dispatch.id,
          sosStage: stage,
          dispatchHistory: events,
        }
      : inc
  )

  const nextReports = state.reports.map((rep) => {
    if (!idsMatch(rep.linkedIncidentId, targetId) && !idsMatch(rep.backendIncidentId, targetId)) {
      return rep
    }
    return {
      ...rep,
      backendIncidentId: dispatch.incident_id,
      status: reportStatus,
      sosDispatchId: dispatch.id,
      sosStage: stage,
      dispatchHistory: events,
      timeline: isResolved && Array.isArray(rep.timeline)
        ? rep.timeline.map((t) => ({
            ...t,
            completed: true,
            date: t.date === 'Pending' ? 'Closed via SOS' : t.date,
          }))
        : rep.timeline,
    }
  })

  return {
    ...state,
    incidents: nextIncidents,
    reports: nextReports,
  }
}
