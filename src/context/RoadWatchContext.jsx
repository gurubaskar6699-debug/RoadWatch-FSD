import React, { createContext, useContext, useState, useEffect } from 'react'
import {
  citizenReports,
  mapIncidents,
  activityTimeline,
  liveAlerts,
} from '../data/mockData'

const RoadWatchContext = createContext()

const STORAGE_KEY = 'roadwatch-fsd-state-v1'

const ISSUE_TO_TYPE = {
  'Pothole Cluster': 'pothole',
  'Pothole': 'pothole',
  'Surface Damage': 'surface_damage',
  'Surface Crack': 'surface_damage',
  'Waterlogging': 'waterlogging',
  'Traffic Hazard': 'traffic_hazard',
}

const DEFAULT_COORDS = [
  { lat: 12.9716, lng: 77.5946 },
  { lat: 12.9352, lng: 77.6245 },
  { lat: 12.9784, lng: 77.6408 },
  { lat: 12.9592, lng: 77.6974 },
  { lat: 12.9141, lng: 77.6412 },
]

function loadSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw)
  } catch {
    return null
  }
}

export function RoadWatchProvider({ children }) {
  const saved = loadSavedState()

  const [reports, setReports] = useState(() => saved?.reports || citizenReports)
  const [incidents, setIncidents] = useState(() => saved?.incidents || mapIncidents)
  const [activities, setActivities] = useState(() => saved?.activities || activityTimeline)
  const [alerts, setAlerts] = useState(() => saved?.alerts || liveAlerts)
  const [sosDispatches, setSosDispatches] = useState(() => saved?.sosDispatches || [])

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ reports, incidents, activities, alerts, sosDispatches })
      )
    } catch {
      // Ignore storage quota errors
    }
  }, [reports, incidents, activities, alerts, sosDispatches])

  const addReport = ({
    area,
    issueType = 'Pothole Cluster',
    severity = 'high',
    description,
    contractor = 'RoadTech Solutions',
    reporter = 'Citizen Report',
    lat,
    lng,
  }) => {
    const now = new Date()
    const formattedDate = now.toISOString().split('T')[0]
    const formattedTime = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    const nextNum = String(reports.length + 1).padStart(3, '0')
    const reportId = `REP-2026-${nextNum}`

    const etaDate = new Date(now.getTime() + (severity === 'critical' ? 2 : 5) * 86400000)
      .toISOString()
      .split('T')[0]

    const newReport = {
      id: reportId,
      area: area.trim(),
      issueType,
      severity,
      dateSubmitted: formattedDate,
      contractor,
      status: 'active',
      estimatedResolution: etaDate,
      description: description.trim(),
      timeline: [
        {
          stage: 'Report Submitted',
          date: `${formattedDate} ${formattedTime}`,
          desc: `Logged via ${reporter}.`,
          completed: true,
        },
        {
          stage: 'AI Classification',
          date: `${formattedDate} ${formattedTime}`,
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

    const fallbackCoord = DEFAULT_COORDS[reports.length % DEFAULT_COORDS.length]
    const newIncident = {
      id: Date.now(),
      lat: typeof lat === 'number' ? lat : fallbackCoord.lat + ((reports.length % 3) - 1) * 0.006,
      lng: typeof lng === 'number' ? lng : fallbackCoord.lng + ((reports.length % 3) - 1) * 0.008,
      type: ISSUE_TO_TYPE[issueType] || 'pothole',
      severity,
      title: `${issueType} - ${area.trim()}`,
      reportedAt: `${formattedDate} ${formattedTime}`,
      status: 'active',
      description: description.trim(),
      reporter,
      repairTeam: contractor,
      eta: severity === 'critical' ? '2 hours' : '4 hours',
    }

    const newActivity = {
      id: Date.now() + 1,
      time: 'Just now',
      event: `New ${issueType.toLowerCase()} reported (${reportId})`,
      location: area.trim(),
      severity: severity === 'critical' || severity === 'high' ? 'high' : 'info',
      icon: 'AlertCircle',
    }

    setReports(prev => [newReport, ...prev])
    setIncidents(prev => [newIncident, ...prev])
    setActivities(prev => [newActivity, ...prev].slice(0, 12))

    if (severity === 'critical' || severity === 'high') {
      setAlerts(prev => [
        {
          id: Date.now() + 2,
          type: severity === 'critical' ? 'critical' : 'warning',
          message: `${severity.toUpperCase()}: ${issueType} reported at ${area.trim()} (${reportId})`,
          time: 'Just now',
          priority: severity === 'critical' ? 1 : 2,
        },
        ...prev,
      ].slice(0, 8))
    }

    return newReport
  }

  const advanceReportStage = (reportId) => {
    const now = new Date()
    const stamp = `${now.toISOString().split('T')[0]} ${now.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })}`

    setReports(prev =>
      prev.map(rep => {
        if (rep.id !== reportId) return rep
        const nextIdx = rep.timeline.findIndex(step => !step.completed)
        if (nextIdx === -1) return rep

        const updatedTimeline = rep.timeline.map((step, idx) =>
          idx === nextIdx ? { ...step, completed: true, date: stamp } : step
        )
        const allDone = updatedTimeline.every(step => step.completed)
        const nextStageName = updatedTimeline[nextIdx].stage

        let nextStatus = rep.status
        if (allDone) {
          nextStatus = 'completed'
        } else if (
          nextStageName.includes('Repair') ||
          nextStageName.includes('Contractor')
        ) {
          nextStatus = 'repair_in_progress'
        }

        setActivities(actPrev => [
          {
            id: Date.now(),
            time: 'Just now',
            event: `${nextStageName} (${rep.id})`,
            location: rep.area,
            severity: allDone ? 'success' : 'info',
            icon: allDone ? 'CheckCircle' : 'ClipboardCheck',
          },
          ...actPrev,
        ].slice(0, 12))

        return { ...rep, status: nextStatus, timeline: updatedTimeline }
      })
    )
  }

  const updateIncidentStatus = (incidentId, nextStatus) => {
    setIncidents(prev =>
      prev.map(inc => (inc.id === incidentId ? { ...inc, status: nextStatus } : inc))
    )
    const target = incidents.find(i => i.id === incidentId)
    if (target) {
      setActivities(prev => [
        {
          id: Date.now(),
          time: 'Just now',
          event: `Incident status updated to ${nextStatus.replace(/_/g, ' ')}`,
          location: target.title,
          severity: nextStatus === 'completed' ? 'success' : 'info',
          icon: nextStatus === 'completed' ? 'CheckCircle' : 'Truck',
        },
        ...prev,
      ].slice(0, 12))
    }
  }

  const triggerSosDispatch = ({ title, desc, facilityName, number }) => {
    const dispatch = {
      id: Date.now(),
      title,
      desc,
      facilityName: facilityName || 'Central Emergency Command',
      number: number || '112',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      status: 'dispatched',
    }
    setSosDispatches(prev => [dispatch, ...prev].slice(0, 5))
    setActivities(prev => [
      {
        id: Date.now() + 1,
        time: 'Just now',
        event: `SOS Dispatch: ${title}`,
        location: dispatch.facilityName,
        severity: 'high',
        icon: 'Navigation',
      },
      ...prev,
    ].slice(0, 12))
    setAlerts(prev => [
      {
        id: Date.now() + 2,
        type: 'critical',
        message: `SOS Active: ${title} routed via ${dispatch.facilityName}`,
        time: 'Just now',
        priority: 1,
      },
      ...prev,
    ].slice(0, 8))
    return dispatch
  }

  const clearSosDispatch = (id) => {
    setSosDispatches(prev => prev.filter(d => d.id !== id))
  }

  const resetDemoData = () => {
    localStorage.removeItem(STORAGE_KEY)
    setReports(citizenReports)
    setIncidents(mapIncidents)
    setActivities(activityTimeline)
    setAlerts(liveAlerts)
    setSosDispatches([])
  }

  return (
    <RoadWatchContext.Provider
      value={{
        reports,
        incidents,
        activities,
        alerts,
        sosDispatches,
        addReport,
        advanceReportStage,
        updateIncidentStatus,
        triggerSosDispatch,
        clearSosDispatch,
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
