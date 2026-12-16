import React, { useState, useEffect, useMemo, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useTheme } from '../context/ThemeContext'
import { useAuth } from '../context/AuthContext'
import { getRoadSosPermissions } from '../context/authSession'
import { useRoadWatch, DISPATCH_STAGES } from '../context/RoadWatchContext'
import OperatorLoginCard from '../components/auth/OperatorLoginCard'
import GlassPanel from '../components/ui/GlassPanel'
import StatusBadge from '../components/ui/StatusBadge'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts'
import {
  PhoneCall, ShieldAlert, Shield, Radio, Search, Star,
  Compass, Phone, Check, X, Clock, Users, CheckCircle2,
  AlertTriangle, Play, RotateCcw, ArrowRight, FileText, Info, Database, ServerOff, RefreshCw
} from 'lucide-react'
import { useEmergencyData } from '../hooks/useEmergencyData'
import AccidentReportForm from '../components/emergency/AccidentReportForm'
import TriageResult from '../components/emergency/TriageResult'
import FacilityRecommendations from '../components/emergency/FacilityRecommendations'
import RouteDetails from '../components/emergency/RouteDetails'
import DispatchTimeline from '../components/emergency/DispatchTimeline'
import {
  emergencyQuickActions,
  emergencyFacilities,
  responseTimeAnalytics
} from '../data/mockData'

function projectToSvg(lat, lng) {
  if (typeof lat !== 'number' || typeof lng !== 'number') {
    return { x: 400, y: 250 }
  }
  const minLat = 12.895
  const maxLat = 13.000
  const minLng = 77.530
  const maxLng = 77.770
  const x = Math.min(720, Math.max(80, ((lng - minLng) / (maxLng - minLng)) * 640 + 80))
  const y = Math.min(430, Math.max(70, (1 - (lat - minLat) / (maxLat - minLat)) * 360 + 70))
  return { x: Math.round(x), y: Math.round(y) }
}

function calcSchematicKm(lat1, lng1, lat2, lng2) {
  if ([lat1, lng1, lat2, lng2].some((v) => typeof v !== 'number')) return null
  const R = 6371
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLng = ((lng2 - lng1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2)
  return (R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1)
}

function formatHazardType(type) {
  if (!type) return 'Road Hazard'
  return type.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

export default function RoadSoS() {
  const { isDark } = useTheme()
  const { operator, isAuthenticated, isAdmin } = useAuth()
  const permissions = useMemo(
    () => getRoadSosPermissions({ isAuthenticated, isAdmin, operator }),
    [isAuthenticated, isAdmin, operator]
  )
  const location = useLocation()
  const navigate = useNavigate()
  const syncedRouteKeyRef = useRef(null)
  const {
    incidents,
    sosDispatches,
    activeSosIncidentId,
    selectedSosFacilityId,
    setSelectedSosFacilityId,
    selectSosIncident,
    triggerSosDispatch,
    advanceSosStage,
    clearSosDispatch,
    simulateEmergencyScenario,
    resetDemoData,
    addReport,
    syncBackendDispatch,
  } = useRoadWatch()

  const emergency = useEmergencyData()
  const [facilityFilter, setFacilityFilter] = useState('')
  const [backendFallbackNotice, setBackendFallbackNotice] = useState(null)
  const [missingBackendIncident, setMissingBackendIncident] = useState(null)

  const selectedBackendFacility = useMemo(() => {
    const recs = emergency.nearbyData?.recommendations || []
    return recs.find((r) => r?.facility?.id === emergency.selectedFacilityId)?.facility || recs[0]?.facility || null
  }, [emergency.nearbyData, emergency.selectedFacilityId])

  useEffect(() => {
    const inc = emergency.selectedIncident
    if (!inc) return
    emergency.fetchNearbyFacilities(inc.latitude, inc.longitude, facilityFilter || null)
  }, [emergency.selectedIncident?.id, facilityFilter])

  useEffect(() => {
    const inc = emergency.selectedIncident
    const fac = selectedBackendFacility
    if (!inc || !fac) return
    emergency.fetchRouteEstimate(inc.latitude, inc.longitude, fac.latitude, fac.longitude)
  }, [emergency.selectedIncident?.id, selectedBackendFacility?.id])

  useEffect(() => {
    if (emergency.activeDispatchForSelected?.id) {
      emergency.loadDispatchHistory(emergency.activeDispatchForSelected.id)
    }
  }, [emergency.activeDispatchForSelected?.id])

  const handleBackendAccidentSubmit = async (payload) => {
    setBackendFallbackNotice(null)
    const res = await emergency.submitBackendIncident(payload)
    if (res.ok) {
      const severityMap = {
        CRITICAL: 'critical',
        HIGH: 'high',
        MEDIUM: 'medium',
        LOW: 'low',
      }
      addReport({
        area: payload.location_label,
        issueType: 'Road Accident',
        severity: severityMap[res.incident?.priority] || 'high',
        description: `[Backend ${res.incident.id}] ${payload.description}`,
        reporter: 'RoadSOS Accident Intake',
        lat: payload.latitude,
        lng: payload.longitude,
        incidentId: res.incident.id,
        backendIncidentId: res.incident.id,
        backendPriority: res.incident.priority,
        demoGenerated: Boolean(payload.is_simulated),
      })
      setMissingBackendIncident(null)
      showNotice(
        'info',
        `Backend-persisted incident ${res.incident.id} created (Priority: ${res.incident.priority}). Select a nearby care facility and review OSRM route below.`
      )
      return res
    }

    if (res.isNetworkError) {
      const createdLocal = addReport({
        area: payload.location_label,
        issueType: 'Road Accident',
        severity:
          payload.reported_injury_severity === 'critical_life_threatening' ||
          payload.reported_injury_severity === 'severe'
            ? 'critical'
            : 'high',
        description: `[Local Fallback — Backend Offline] ${payload.description}`,
        reporter: 'RoadSOS Local Fallback',
        lat: payload.latitude,
        lng: payload.longitude,
        demoGenerated: Boolean(payload.is_simulated),
      })
      setBackendFallbackNotice(
        `Backend unavailable. RoadSOS is operating in local demo mode (${createdLocal.id} saved to LocalStorage; not persisted to SQLite).`
      )
    } else {
      setBackendFallbackNotice(`Backend validation error: ${res.error}`)
    }
    return res
  }

  const [activeCategory, setActiveCategory] = useState('All')
  const [searchTerm, setSearchTerm] = useState('')
  const [activeAlert, setActiveAlert] = useState(null)
  const [showResetConfirm, setShowResetConfirm] = useState(false)
  const [feedbackNotice, setFeedbackNotice] = useState(null)

  const escalatedFromRoute = location.state?.escalatedIncident || null

  useEffect(() => {
    if (!escalatedFromRoute?.id) return
    if (syncedRouteKeyRef.current === location.key) return
    syncedRouteKeyRef.current = location.key
    selectSosIncident(escalatedFromRoute.id)

    const backendTargetId = String(escalatedFromRoute.backendIncidentId || escalatedFromRoute.id)
    emergency.lookupIncidentById(backendTargetId).then((res) => {
      if (res.found && res.incident) {
        setMissingBackendIncident(null)
        if (!res.incident.priority || !res.incident.triage_assessment) {
          emergency.assessIncidentPriority(res.incident.id)
        }
        showNotice(
          'info',
          `Loaded escalated backend incident ${res.incident.id} — priority, nearby facilities, and OSRM route synchronized.`
        )
      } else if (res.status === 404) {
        setMissingBackendIncident(escalatedFromRoute)
      } else if (res.isNetworkError) {
        setBackendFallbackNotice(
          `Backend offline while escalating incident ${escalatedFromRoute.id}: using LocalStorage workflow fallback.`
        )
      }
    })

    navigate(location.pathname, { replace: true, state: null })
  }, [escalatedFromRoute?.id, location.key, location.pathname, selectSosIncident, navigate, emergency.lookupIncidentById, emergency.assessIncidentPriority])

  const handlePersistEscalatedIncident = async () => {
    if (!missingBackendIncident) return
    const severityMap = {
      critical: 'severe',
      high: 'moderate',
      medium: 'minor',
      low: 'none',
    }
    const typeMap = {
      road_accident: 'collision',
      traffic_hazard: 'road_debris',
    }
    const res = await emergency.submitBackendIncident({
      id: String(missingBackendIncident.id),
      incident_type: typeMap[missingBackendIncident.type] || 'collision',
      latitude: Number(missingBackendIncident.lat) || 12.9716,
      longitude: Number(missingBackendIncident.lng) || 77.5946,
      location_label: missingBackendIncident.area || missingBackendIncident.title || 'Escalated Incident',
      description:
        (missingBackendIncident.description && missingBackendIncident.description.trim().length >= 5
          ? missingBackendIncident.description
          : `${missingBackendIncident.title || 'Escalated road incident'} from Live Road Map`),
      reported_injury_severity: severityMap[missingBackendIncident.severity] || 'unknown',
      people_involved: 1,
      road_blockage: 'partial_lane',
      immediate_hazards: [],
      is_simulated: false,
      auto_assess_priority: true,
    })
    if (res.ok) {
      setMissingBackendIncident(null)
      showNotice(
        'info',
        `Persisted incident ${res.incident.id} to SQLite preserving original ID, assessed priority (${res.incident.priority}), and loaded nearby facilities.`
      )
    } else {
      setBackendFallbackNotice(`Unable to persist escalated incident: ${res.error}`)
    }
  }

  const handleCreateBackendDispatch = async (payload) => {
    const res = await emergency.createBackendDispatch(payload)
    if (res?.ok && res?.dispatch?.id) {
      syncBackendDispatch({ incidentId: res.dispatch.incident_id, dispatch: res.dispatch })
    }
    return res
  }

  const handleAdvanceBackendDispatch = async (dispatchId, payload) => {
    const res = await emergency.advanceBackendDispatch(dispatchId, payload)
    if (res?.ok && res?.dispatch?.id) {
      syncBackendDispatch({ incidentId: res.dispatch.incident_id, dispatch: res.dispatch })
    }
    return res
  }

  const activeIncident = useMemo(() => {
    if (activeSosIncidentId !== null && activeSosIncidentId !== undefined) {
      const found = incidents.find((i) => String(i.id) === String(activeSosIncidentId))
      if (found) return found
    }
    if (escalatedFromRoute) {
      return incidents.find((i) => String(i.id) === String(escalatedFromRoute.id)) || escalatedFromRoute
    }
    return null
  }, [incidents, activeSosIncidentId, escalatedFromRoute])

  const selectedFacility =
    emergencyFacilities.find((f) => f.id === selectedSosFacilityId) || emergencyFacilities[0]

  const activeDispatchForIncident = useMemo(() => {
    if (!activeIncident) return null
    return (
      sosDispatches.find(
        (d) => String(d.incidentId) === String(activeIncident.id) && d.status !== 'resolved'
      ) || null
    )
  }, [sosDispatches, activeIncident])

  const filteredFacilities = emergencyFacilities.filter((facility) => {
    const matchesCategory = activeCategory === 'All' || facility.type === activeCategory
    const matchesSearch =
      facility.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      facility.officerOnDuty?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      facility.doctorOnDuty?.toLowerCase().includes(searchTerm.toLowerCase())
    return matchesCategory && matchesSearch
  })

  const showNotice = (type, text) => {
    setFeedbackNotice({ type, text })
  }

  const triggerQuickAction = (action) => {
    if (activeIncident && activeDispatchForIncident) {
      showNotice(
        'warning',
        `Active dispatch ${activeDispatchForIncident.id} already exists for "${activeIncident.title}". Advance its stage below instead of creating a duplicate.`
      )
      return
    }

    const facilityContext =
      action.id === 'alert'
        ? 'Corridor V2X Hazard Broadcast (Simulated)'
        : `${selectedFacility.name} (Simulated)`

    setActiveAlert({
      id: action.id,
      title: action.label,
      desc:
        action.id === 'alert'
          ? `SIMULATED DEMO BROADCAST: Corridor hazard warning prepared${activeIncident ? ` for ${activeIncident.area || activeIncident.title}` : ''}. No real vehicles or public alert networks are contacted.`
          : `SIMULATED DEMO DISPATCH: Initiating ${action.label} workflow via ${selectedFacility.name} (${action.number || 'Simulated Channel'})${activeIncident ? ` for ${activeIncident.title}` : ''}.`,
      number: action.number || 'Simulated Channel',
      facilityName: facilityContext,
    })
  }

  const handleConfirmDispatch = () => {
    if (!activeAlert) return
    const result = triggerSosDispatch({
      title: activeAlert.title,
      desc: activeAlert.desc,
      actionType: activeAlert.id,
      facilityId: activeAlert.id === 'alert' ? null : selectedFacility?.id,
      facilityName: activeAlert.facilityName,
      number: activeAlert.number,
      incidentId: activeIncident?.id ?? null,
      isSimulated: true,
    })

    if (result?.duplicate) {
      showNotice(
        'warning',
        `Duplicate prevented: active dispatch ${result.dispatch.id} already exists for this incident.`
      )
    } else if (result?.dispatch) {
      showNotice(
        'info',
        `Simulated dispatch ${result.dispatch.id} created at stage "${result.dispatch.currentStage}".`
      )
    }
    setActiveAlert(null)
  }

  const handleRunSimulation = () => {
    const res = simulateEmergencyScenario()
    if (res?.duplicate) {
      showNotice(
        'warning',
        `Demo simulation ${res.dispatch.id} is already active. Advance its lifecycle below or reset demo data.`
      )
    } else if (res?.dispatch) {
      showNotice(
        'info',
        `Demo simulation started (${res.dispatch.id}). Progress through all 7 stages below.`
      )
    }
  }

  const handleConfirmReset = async () => {
    resetDemoData()
    setMissingBackendIncident(null)
    let backendNote = 'Local simulator records reset only.'
    if (emergency.backendStatus === 'connected') {
      if (!permissions.canResetBackendDemo) {
        backendNote = permissions.resetDenialReason
      } else {
        const res = await emergency.resetDemoRecords()
        if (res.ok && res.summary) {
          backendNote = `Backend SQLite deleted ${res.summary.deleted_simulated_incidents} simulated incident(s), ${res.summary.deleted_simulated_dispatches} simulated dispatch(es), and preserved ${res.summary.preserved_incidents} genuine incident(s).`
        } else {
          backendNote = `Backend reset error: ${res.error}`
        }
      }
    }
    setShowResetConfirm(false)
    showNotice(
      permissions.canResetBackendDemo || emergency.backendStatus !== 'connected' ? 'info' : 'warning',
      `Local demo simulator records reset (user records preserved). ${backendNote}`
    )
  }

  const facilityCoord = projectToSvg(selectedFacility.lat, selectedFacility.lng)
  const incidentCoord = activeIncident
    ? projectToSvg(activeIncident.lat, activeIncident.lng)
    : null
  const routePath = incidentCoord
    ? `M ${facilityCoord.x},${facilityCoord.y} L ${facilityCoord.x},${incidentCoord.y} L ${incidentCoord.x},${incidentCoord.y}`
    : null
  const schematicDistanceKm = activeIncident
    ? calcSchematicKm(
        selectedFacility.lat,
        selectedFacility.lng,
        activeIncident.lat,
        activeIncident.lng
      )
    : null

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.5 }}
      className="p-1 sm:p-2"
    >
      {/* Header + Demo Actions */}
      <div className="mb-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-2 flex-wrap" style={{ color: 'var(--text-primary)' }}>
            Emergency Dispatch <span style={{ color: 'var(--danger)' }}>RoadSoS</span>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-500 border border-amber-500/30">
              Demo Workflow
            </span>
          </h1>
          <p className="text-sm mt-2" style={{ color: 'var(--text-secondary)' }}>
            Simulated emergency triage, schematic responder routing, and 7-stage dispatch lifecycle coordination.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
          <button
            type="button"
            onClick={handleRunSimulation}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white shadow-md transition-transform hover:scale-[1.02] cursor-pointer"
            style={{ background: 'linear-gradient(135deg, #DC2626, #EF4444)' }}
          >
            <Play className="w-3.5 h-3.5" />
            Run Emergency Simulation (Demo)
          </button>

          <button
            type="button"
            onClick={() => setShowResetConfirm(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold border border-[var(--border-color)] bg-[var(--bg-card)] text-primary hover:border-amber-500 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {permissions.canResetBackendDemo ? 'Reset Demo Data (Admin)' : 'Reset Local Simulator'}
          </button>
        </div>
      </div>

      {/* Explicit Simulation Notice */}
      <div className="mb-5 px-4 py-3 rounded-xl border border-amber-500/25 bg-amber-500/10 flex items-start gap-3">
        <Info className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-primary)' }}>
          <span className="font-bold text-amber-500 uppercase tracking-wider mr-1.5">Simulated Environment:</span>
          All responder facilities, bed counts, ETAs, schematic distances, and vector map routes shown on RoadSoS are{' '}
          <strong>demonstration data only</strong>. No real 108/100/112 emergency services, live ambulances, hospital systems, or live GPS feeds are connected.
        </p>
      </div>

      {/* Feedback Banner */}
      {feedbackNotice && (
        <div
          className={`mb-5 px-4 py-3 rounded-xl border flex items-center justify-between gap-3 ${
            feedbackNotice.type === 'warning'
              ? isDark
                ? 'border-amber-500/30 bg-amber-500/10 text-amber-400'
                : 'border-amber-500/40 bg-amber-50 text-amber-800'
              : isDark
              ? 'border-blue-500/30 bg-blue-500/10 text-blue-400'
              : 'border-blue-500/30 bg-blue-50 text-blue-800'
          }`}
        >
          <span className="text-xs font-medium">{feedbackNotice.text}</span>
          <button
            type="button"
            onClick={() => setFeedbackNotice(null)}
            className="text-secondary hover:text-primary cursor-pointer"
            aria-label="Dismiss notice"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* BACKEND ACCIDENT-TO-CARE COORDINATION PIPELINE (FastAPI + SQLite + OSRM) */}
      <div className="mb-8 space-y-5">
        <OperatorLoginCard />

        <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{
                background:
                  emergency.backendStatus === 'connected'
                    ? 'rgba(16, 185, 129, 0.14)'
                    : 'rgba(239, 68, 68, 0.14)',
                color: emergency.backendStatus === 'connected' ? '#10B981' : '#EF4444',
              }}
            >
              {emergency.backendStatus === 'connected' ? <Database size={18} /> : <ServerOff size={18} />}
            </div>
            <div>
              <div className="text-xs font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                RoadSOS Backend Coordination Hub
                <span
                  className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                  style={{
                    background:
                      emergency.backendStatus === 'connected'
                        ? 'rgba(16, 185, 129, 0.15)'
                        : 'rgba(239, 68, 68, 0.15)',
                    color: emergency.backendStatus === 'connected' ? '#10B981' : '#EF4444',
                  }}
                >
                  {emergency.backendStatus === 'connected'
                    ? 'Backend-persisted (SQLite)'
                    : emergency.backendStatus === 'checking'
                    ? 'Checking Backend...'
                    : 'Backend Offline — Local Fallback Only'}
                </span>
              </div>
              <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                Citizen Report &rarr; Explainable Priority &rarr; Sample Facility Ranking &rarr; OSRM Road Route &rarr; Human Confirmation &rarr; 7-Stage Dispatch
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {emergency.incidents.length > 0 && (
              <select
                aria-label="Select backend-persisted incident"
                value={emergency.selectedIncidentId || ''}
                onChange={(e) => emergency.setSelectedIncidentId(e.target.value)}
                className="bg-[var(--bg-main)] px-3 py-2 rounded-xl border border-[var(--border-color)] text-xs text-primary max-w-xs"
              >
                {emergency.incidents.map((inc) => (
                  <option key={inc.id} value={inc.id}>
                    {inc.id} — {inc.location_label} ({inc.priority || 'UNASSESSED'})
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={emergency.syncBackend}
              disabled={emergency.loading.sync}
              className="px-3 py-2 rounded-xl text-xs font-semibold border border-[var(--border-color)] text-primary flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw size={13} className={emergency.loading.sync ? 'animate-spin' : ''} />
              Sync Backend
            </button>
          </div>
        </div>

        {(backendFallbackNotice || emergency.backendError) && (
          <div
            className="px-4 py-3 rounded-xl border text-xs flex items-center justify-between gap-3"
            style={{
              background: 'rgba(239, 68, 68, 0.1)',
              borderColor: 'rgba(239, 68, 68, 0.35)',
              color: '#EF4444',
            }}
          >
            <span>{backendFallbackNotice || emergency.backendError}</span>
            <button
              type="button"
              onClick={() => {
                setBackendFallbackNotice(null)
                emergency.clearError()
              }}
              className="cursor-pointer"
              aria-label="Dismiss backend error"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {missingBackendIncident && (
          <div
            className="px-4 py-3.5 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-3"
            style={{
              background: 'rgba(251, 191, 36, 0.1)',
              borderColor: 'rgba(251, 191, 36, 0.35)',
              color: 'var(--text-primary)',
            }}
          >
            <div>
              <strong className="text-amber-500">Local-Only Escalated Incident (#{String(missingBackendIncident.id)}):</strong>{' '}
              &ldquo;{missingBackendIncident.title}&rdquo; was not found in SQLite backend storage (no duplicate created automatically).
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePersistEscalatedIncident}
                disabled={emergency.loading.incidentSubmit}
                className="px-3 py-1.5 rounded-lg text-xs font-bold text-white cursor-pointer disabled:opacity-50"
                style={{ background: 'linear-gradient(135deg, #2563EB, #10B981)' }}
              >
                {emergency.loading.incidentSubmit
                  ? 'Persisting...'
                  : `Persist Original ID (${String(missingBackendIncident.id)}) to SQLite`}
              </button>
              <button
                type="button"
                onClick={() => setMissingBackendIncident(null)}
                className="text-secondary hover:text-primary cursor-pointer"
                aria-label="Dismiss missing backend notice"
              >
                <X size={14} />
              </button>
            </div>
          </div>
        )}

        <AccidentReportForm
          onSubmit={handleBackendAccidentSubmit}
          submitting={emergency.loading.incidentSubmit}
          backendStatus={emergency.backendStatus}
        />

        {emergency.selectedIncident && (
          <div className="space-y-5">
            <TriageResult
              triage={emergency.triageResult}
              onRecalculate={() => emergency.assessIncidentPriority(emergency.selectedIncident.id)}
              loading={emergency.loading.triage}
              canOperate={permissions.canRunTriage}
              sourceLabel={emergency.selectedIncident.is_simulated ? 'Backend-persisted + Simulated' : 'Backend-persisted'}
            />

            <FacilityRecommendations
              nearbyData={emergency.nearbyData}
              selectedFacilityId={selectedBackendFacility?.id || null}
              onSelectFacility={emergency.setSelectedFacilityId}
              loading={emergency.loading.facilities}
              facilityTypeFilter={facilityFilter}
              onChangeFilter={setFacilityFilter}
            />

            <RouteDetails
              incident={emergency.selectedIncident}
              facility={selectedBackendFacility}
              routeEstimate={emergency.routeEstimate}
              loading={emergency.loading.route}
              onRefreshRoute={() =>
                selectedBackendFacility &&
                emergency.fetchRouteEstimate(
                  emergency.selectedIncident.latitude,
                  emergency.selectedIncident.longitude,
                  selectedBackendFacility.latitude,
                  selectedBackendFacility.longitude
                )
              }
            />

            <DispatchTimeline
              dispatch={emergency.activeDispatchForSelected}
              events={emergency.dispatchHistory.length > 0 ? emergency.dispatchHistory : emergency.activeDispatchForSelected?.events || []}
              selectedIncident={emergency.selectedIncident}
              selectedFacility={selectedBackendFacility}
              routeEstimate={emergency.routeEstimate}
              loading={emergency.loading.dispatchCreate || emergency.loading.dispatchAdvance}
              canOperate={permissions.canCreateDispatch}
              operatorIdentity={permissions.operatorReadOnlyLabel}
              authError={emergency.backendError}
              onCreateDispatch={handleCreateBackendDispatch}
              onAdvanceStage={handleAdvanceBackendDispatch}
              stages={DISPATCH_STAGES}
            />
          </div>
        )}
      </div>

      {/* ACTIVE ESCALATED INCIDENT PANEL */}
      <GlassPanel className="mb-6" padding="p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[var(--border-color)]">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-red-500">
              Active Emergency Incident Source
            </span>
            <h2 className="text-base font-bold mt-1" style={{ color: 'var(--text-primary)' }}>
              {activeIncident ? activeIncident.title : 'No Active Incident Selected'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={activeIncident ? String(activeIncident.id) : ''}
              onChange={(e) => {
                const val = e.target.value
                selectSosIncident(val || null)
              }}
              aria-label="Select incident for RoadSoS"
              className="bg-[var(--bg-main)] px-3 py-2 rounded-xl border border-[var(--border-color)] text-xs text-primary max-w-xs"
            >
              <option value="">-- Select an incident to respond to --</option>
              {incidents.map((inc) => (
                <option key={inc.id} value={String(inc.id)}>
                  {inc.id} — {inc.title} ({inc.severity.toUpperCase()})
                </option>
              ))}
            </select>

            <Link
              to="/live-map"
              className="px-3 py-2 rounded-xl text-xs font-semibold border border-[var(--border-color)] text-secondary hover:text-primary transition-colors"
            >
              Choose from Live Map
            </Link>
          </div>
        </div>

        {activeIncident ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 pt-4">
            <div className="bg-[var(--elevated-surface)] p-3 rounded-xl border border-[var(--border-color)]">
              <span className="text-[10px] uppercase font-semibold text-secondary block">Incident ID</span>
              <span className="text-xs font-bold font-mono mt-1 block" style={{ color: 'var(--text-primary)' }}>
                {String(activeIncident.id)}
              </span>
            </div>
            <div className="bg-[var(--elevated-surface)] p-3 rounded-xl border border-[var(--border-color)]">
              <span className="text-[10px] uppercase font-semibold text-secondary block">Location</span>
              <span className="text-xs font-bold mt-1 block truncate" style={{ color: 'var(--text-primary)' }}>
                {activeIncident.area || activeIncident.title}
              </span>
            </div>
            <div className="bg-[var(--elevated-surface)] p-3 rounded-xl border border-[var(--border-color)]">
              <span className="text-[10px] uppercase font-semibold text-secondary block">Coordinates</span>
              <span className="text-xs font-bold font-mono mt-1 block" style={{ color: 'var(--text-primary)' }}>
                {typeof activeIncident.lat === 'number' && typeof activeIncident.lng === 'number'
                  ? `${activeIncident.lat.toFixed(4)}, ${activeIncident.lng.toFixed(4)}`
                  : 'N/A'}
              </span>
            </div>
            <div className="bg-[var(--elevated-surface)] p-3 rounded-xl border border-[var(--border-color)]">
              <span className="text-[10px] uppercase font-semibold text-secondary block">Hazard Type</span>
              <span className="text-xs font-bold mt-1 block" style={{ color: 'var(--text-primary)' }}>
                {formatHazardType(activeIncident.type)}
              </span>
            </div>
            <div className="bg-[var(--elevated-surface)] p-3 rounded-xl border border-[var(--border-color)]">
              <span className="text-[10px] uppercase font-semibold text-secondary block">Severity & Status</span>
              <div className="flex flex-wrap items-center gap-1.5 mt-1">
                <StatusBadge status={activeIncident.severity} size="sm" />
                <StatusBadge status={activeIncident.status} size="sm" />
              </div>
            </div>
            <div className="bg-[var(--elevated-surface)] p-3 rounded-xl border border-[var(--border-color)]">
              <span className="text-[10px] uppercase font-semibold text-secondary block">Linked Report</span>
              <span className="text-xs font-bold mt-1 flex items-center gap-1" style={{ color: 'var(--text-primary)' }}>
                <FileText className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" />
                {activeIncident.linkedReportId || 'Standalone Incident'}
              </span>
            </div>
          </div>
        ) : (
          <div className="pt-4 text-xs text-secondary flex flex-wrap items-center justify-between gap-3">
            <span>
              Select an incident from the dropdown above, escalate an incident from the Live Road Map, or click{' '}
              <strong>Run Emergency Simulation (Demo)</strong> to test the full 7-stage emergency workflow.
            </span>
          </div>
        )}
      </GlassPanel>

      {/* DISPATCH LIFECYCLE TRACKER */}
      {sosDispatches.length > 0 && (
        <div className="mb-6 flex flex-col gap-4">
          {sosDispatches.map((d) => {
            const isResolved = d.status === 'resolved' || d.currentStageIndex >= DISPATCH_STAGES.length - 1
            const nextStageName = !isResolved ? DISPATCH_STAGES[d.currentStageIndex + 1] : null
            return (
              <GlassPanel
                key={d.id}
                padding="p-5"
                className={`border ${isResolved ? 'border-emerald-500/30' : 'border-red-500/30'}`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-[var(--border-color)]">
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold font-mono text-red-500">{d.id}</span>
                      <span className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                        {d.title}
                      </span>
                      <StatusBadge status={isResolved ? 'resolved' : 'escalated'} size="sm" />
                      {d.demoGenerated && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-500 border border-amber-500/25">
                          DEMO SIMULATED
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-secondary">
                      Incident: <strong className="text-primary">{d.incidentTitle}</strong>
                      {d.incidentId ? ` (${d.incidentId})` : ''}
                      {d.linkedReportId ? ` • Report: ${d.linkedReportId}` : ' • Standalone Incident'}
                      {' • '}Responder: {d.facilityName} ({d.number})
                    </p>
                    <p className="text-[11px] text-secondary">
                      Location: {d.location}
                      {typeof d.lat === 'number' && typeof d.lng === 'number'
                        ? ` (${d.lat.toFixed(4)}, ${d.lng.toFixed(4)})`
                        : ''}
                      {' • '}Created: {d.createdAt || d.time} • Last Updated: {d.updatedAt || d.time}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {!isResolved ? (
                      <button
                        type="button"
                        onClick={() => advanceSosStage(d.id)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white shadow-sm transition-transform hover:scale-[1.02] cursor-pointer"
                        style={{ background: 'linear-gradient(135deg, #2563EB, #3B82F6)' }}
                      >
                        Advance to {nextStageName}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-500/15 text-emerald-500">
                        <CheckCircle2 className="w-4 h-4" /> Lifecycle Resolved
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => clearSosDispatch(d.id)}
                      className="px-3 py-2 rounded-xl text-xs font-semibold border border-[var(--border-color)] text-secondary hover:text-primary cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>

                {/* 7-Stage Stepper */}
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 pt-4">
                  {(d.stageHistory || []).map((step, idx) => {
                    const isCurrent = !isResolved && idx === d.currentStageIndex
                    return (
                      <div
                        key={step.stage}
                        className={`p-2.5 rounded-xl border text-left transition-all ${
                          step.completed
                            ? isCurrent
                              ? 'border-blue-500/50 bg-blue-500/10'
                              : 'border-emerald-500/30 bg-emerald-500/10'
                            : 'border-[var(--border-color)] bg-[var(--elevated-surface)] opacity-70'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <span className="text-[10px] font-bold text-secondary">
                            Step {idx + 1}
                          </span>
                          {step.completed ? (
                            <CheckCircle2
                              className={`w-3.5 h-3.5 ${
                                isCurrent ? 'text-blue-500' : 'text-emerald-500'
                              }`}
                            />
                          ) : (
                            <Clock className="w-3 h-3 text-secondary" />
                          )}
                        </div>
                        <p
                          className="text-[11px] font-bold leading-tight"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {step.stage}
                        </p>
                        <p className="text-[9px] text-secondary mt-1 truncate">
                          {step.timestamp}
                        </p>
                      </div>
                    )
                  })}
                </div>
              </GlassPanel>
            )
          })}
        </div>
      )}

      {/* EMERGENCY QUICK DISPATCH ACTIONS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {emergencyQuickActions.map((action) => (
          <motion.button
            key={action.id}
            onClick={() => triggerQuickAction(action)}
            whileHover={{ y: -4, transition: { duration: 0.2 } }}
            whileTap={{ scale: 0.98 }}
            className="glass-card p-5 relative overflow-hidden text-left border-l-4 cursor-pointer"
            style={{ borderLeftColor: action.themeColor }}
          >
            {action.pulse && (
              <div className="absolute top-4 right-4">
                <div className="pulse-dot" style={{ background: action.themeColor }} />
              </div>
            )}

            <div className="flex items-center gap-3.5">
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center text-white"
                style={{
                  background: `rgba(${
                    action.id === 'ambulance'
                      ? '239,68,68'
                      : action.id === 'hospital'
                      ? '59,130,246'
                      : action.id === 'police'
                      ? '255,122,26'
                      : '251,191,36'
                  }, 0.12)`,
                }}
              >
                {action.id === 'ambulance' && <PhoneCall className="w-6 h-6" style={{ color: action.themeColor }} />}
                {action.id === 'hospital' && <ShieldAlert className="w-6 h-6" style={{ color: action.themeColor }} />}
                {action.id === 'police' && <Shield className="w-6 h-6" style={{ color: action.themeColor }} />}
                {action.id === 'alert' && <Radio className="w-6 h-6" style={{ color: action.themeColor }} />}
              </div>
              <div>
                <h3 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>{action.label}</h3>
                <p className="text-[10px] text-secondary mt-0.5 leading-snug" style={{ color: 'var(--text-secondary)' }}>{action.description}</p>
              </div>
            </div>
          </motion.button>
        ))}
      </div>

      {/* Main Grid Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-5">
        {/* LEFT COLUMN */}
        <div className="xl:col-span-1 flex flex-col gap-4">
          <GlassPanel className="flex flex-col gap-4 h-full" padding="p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
                Simulated Responders
              </h2>
              <span className="text-[9px] font-bold uppercase px-2 py-0.5 rounded bg-amber-500/15 text-amber-500">
                Demo Data
              </span>
            </div>

            <div className="relative">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search simulated centers..."
                className="bg-[var(--bg-main)] w-full pl-8 pr-3 py-2 rounded-xl border border-[var(--border-color)] text-xs focus:outline-none focus:border-red-500 text-primary"
              />
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-secondary" />
            </div>

            <div className="flex gap-1.5 flex-wrap">
              {['All', 'Hospital', 'Police Station'].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  className={`text-[10px] px-2.5 py-1.5 rounded-lg border transition-all duration-300 font-semibold cursor-pointer ${
                    activeCategory === cat
                      ? 'bg-red-500 text-white border-transparent'
                      : isDark
                        ? 'bg-[rgba(15,23,42,0.6)] border-[rgba(56,189,248,0.1)] text-slate-300 hover:bg-[rgba(255,255,255,0.05)]'
                        : 'bg-white border-[var(--border-color)] text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {cat === 'All' ? 'All Services' : cat}
                </button>
              ))}
            </div>

            <div className="flex-1 flex flex-col gap-2 overflow-y-auto max-h-[350px]">
              {filteredFacilities.map((facility) => {
                const distToActive = activeIncident
                  ? calcSchematicKm(facility.lat, facility.lng, activeIncident.lat, activeIncident.lng)
                  : null
                return (
                  <button
                    key={facility.id}
                    onClick={() => setSelectedSosFacilityId(facility.id)}
                    className={`flex flex-col p-3 rounded-xl border transition-all duration-300 text-left border-l-4 cursor-pointer ${
                      selectedFacility.id === facility.id
                        ? isDark
                          ? 'bg-[rgba(239,68,68,0.08)] border-[rgba(239,68,68,0.3)] shadow-[0_0_15px_rgba(239,68,68,0.08)]'
                          : 'bg-[rgba(239,68,68,0.04)] border-[rgba(239,68,68,0.2)]'
                        : 'border-transparent hover:bg-[rgba(255,255,255,0.04)]'
                    }`}
                    style={{ borderLeftColor: facility.type === 'Hospital' ? '#3B82F6' : '#FF7A1A' }}
                  >
                    <div className="flex justify-between items-start gap-2">
                      <span className="text-xs font-bold leading-snug max-w-[75%]" style={{ color: 'var(--text-primary)' }}>
                        {facility.name}
                      </span>
                      <span className="text-[10px] text-blue-500 font-semibold flex items-center gap-0.5 whitespace-nowrap">
                        <Clock className="w-2.5 h-2.5" /> ~{facility.eta} (Sim)
                      </span>
                    </div>
                    <div className="flex justify-between items-center mt-2 text-[10px] text-secondary">
                      <span>
                        {facility.type} • {distToActive ? `~${distToActive} km` : `~${facility.distance} km`} (Sim)
                      </span>
                      <span className={`font-semibold ${facility.capacityStatus === 'critical' ? 'text-red-500' : 'text-emerald-500'}`}>
                        {facility.availability}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          </GlassPanel>
        </div>

        {/* CENTER COLUMN: Simulated Vector Schematic Map */}
        <div className="xl:col-span-2 flex flex-col gap-4">
          <GlassPanel className="flex flex-col min-h-[420px] relative overflow-hidden" padding="p-0">
            <div className="absolute top-4 left-4 z-10 bg-[rgba(7,17,31,0.88)] backdrop-filter backdrop-blur-md px-3.5 py-2.5 rounded-xl border border-[rgba(56,189,248,0.15)] flex flex-col gap-1 pointer-events-none max-w-[85%]">
              <span className="text-[9px] uppercase font-bold text-red-400 tracking-wider">
                Simulated Vector Map (Schematic Projection — Not Live GPS)
              </span>
              <span className="text-[10px] text-white flex items-center gap-1.5 mt-0.5">
                <Compass className="w-3.5 h-3.5 text-red-500" />
                {activeIncident
                  ? `Schematic Line: ${selectedFacility.name} → ${activeIncident.title} (~${schematicDistanceKm ?? selectedFacility.distance} km • Est. ${selectedFacility.eta} Sim)`
                  : `Selected Facility: ${selectedFacility.name} (Select or escalate an incident to project target)`}
              </span>
            </div>

            <div className="flex-1 w-full bg-[#0a1424] relative flex items-center justify-center overflow-hidden">
              <svg viewBox="0 0 800 500" className="w-full h-full opacity-95" xmlns="http://www.w3.org/2000/svg">
                <defs>
                  <pattern id="cityGrid" width="40" height="40" patternUnits="userSpaceOnUse">
                    <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(56, 189, 248, 0.05)" strokeWidth="1" />
                  </pattern>
                </defs>
                <rect width="100%" height="100%" fill="url(#cityGrid)" />

                {/* Schematic Urban Grid */}
                <g stroke="rgba(56, 189, 248, 0.15)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" fill="none">
                  <path d="M 60,150 L 740,150" />
                  <path d="M 60,350 L 740,350" />
                  <path d="M 200,50 L 200,450" />
                  <path d="M 400,50 L 400,450" />
                  <path d="M 600,50 L 600,450" />
                  <path d="M 100,60 L 700,440" stroke="rgba(255, 122, 26, 0.1)" strokeWidth="5" />
                </g>

                {/* Dynamic Schematic Route to Active Incident */}
                {routePath && (
                  <g fill="none" strokeLinecap="round">
                    <path
                      d={routePath}
                      stroke="#EF4444"
                      strokeWidth="3.5"
                      className="animate-route-dash"
                    />
                  </g>
                )}

                {/* Projected Simulated Facilities */}
                {emergencyFacilities.map((fac) => {
                  const pt = projectToSvg(fac.lat, fac.lng)
                  const isSelected = fac.id === selectedFacility.id
                  const pinColor = fac.type === 'Hospital' ? '#3B82F6' : '#FF7A1A'
                  const shortName = fac.name.split(' ').slice(0, 2).join(' ')
                  return (
                    <g
                      key={fac.id}
                      className="cursor-pointer"
                      onClick={() => setSelectedSosFacilityId(fac.id)}
                    >
                      {isSelected && (
                        <circle cx={pt.x} cy={pt.y} r="22" fill="none" stroke={pinColor} strokeWidth="1.5" strokeDasharray="4 3" />
                      )}
                      <circle cx={pt.x} cy={pt.y} r={isSelected ? '14' : '11'} fill={`${pinColor}33`} stroke={pinColor} strokeWidth="2" />
                      <circle cx={pt.x} cy={pt.y} r="5.5" fill={pinColor} />
                      <text x={pt.x} y={pt.y - 18} fill={pinColor} fontSize="10" fontWeight={isSelected ? 'bold' : 'normal'} textAnchor="middle">
                        {shortName} (Sim)
                      </text>
                    </g>
                  )
                })}

                {/* Active Escalated / Selected Incident Pin */}
                {activeIncident && incidentCoord && (
                  <g>
                    <circle cx={incidentCoord.x} cy={incidentCoord.y} r="22" fill="rgba(239, 68, 68, 0.15)" className="animate-ping" style={{ animationDuration: '2s' }} />
                    <polygon
                      points={`${incidentCoord.x},${incidentCoord.y - 18} ${incidentCoord.x + 16},${incidentCoord.y + 10} ${incidentCoord.x - 16},${incidentCoord.y + 10}`}
                      fill="#EF4444"
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                    <circle cx={incidentCoord.x} cy={incidentCoord.y + 2} r="2" fill="#FFFFFF" />
                    <text x={incidentCoord.x} y={incidentCoord.y + 28} fill="#EF4444" fontSize="10.5" fontWeight="bold" textAnchor="middle">
                      {String(activeIncident.id)} • {(activeIncident.area || activeIncident.title).slice(0, 28)}
                    </text>
                  </g>
                )}
              </svg>

              <div className="absolute bottom-4 right-4 flex gap-2">
                <div className="bg-[rgba(7,17,31,0.85)] backdrop-filter backdrop-blur-md px-3 py-1.5 rounded-lg border border-[rgba(255,255,255,0.08)] flex flex-wrap gap-4 text-[10px] text-white">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded bg-[#3B82F6] inline-block" /> Hospital (Sim)
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded bg-[#FF7A1A] inline-block" /> Police (Sim)
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded bg-[#EF4444] inline-block animate-pulse" /> Selected Incident
                  </div>
                </div>
              </div>
            </div>
          </GlassPanel>
        </div>

        {/* RIGHT COLUMN */}
        <div className="xl:col-span-1 flex flex-col gap-4">
          <GlassPanel className="flex flex-col gap-3.5" padding="p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
                Simulated Telemetry
              </h3>
              <span className="text-[9px] font-bold uppercase px-2 py-0.5 rounded bg-amber-500/15 text-amber-500">
                Mock Data
              </span>
            </div>

            {selectedFacility ? (
              <div className="flex flex-col gap-3.5">
                <div className="flex items-start justify-between">
                  <div className="flex flex-col">
                    <span className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>{selectedFacility.name}</span>
                    <span className="text-[10px] mt-0.5 text-blue-500 font-semibold">{selectedFacility.type} (Simulated)</span>
                  </div>
                  <div className="flex items-center gap-1 bg-yellow-50 px-2 py-0.5 rounded border border-yellow-200">
                    <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                    <span className="text-[10px] text-amber-700 font-bold">{selectedFacility.rating}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  <div className="bg-[var(--elevated-surface)] p-2.5 rounded-xl border border-[var(--border-color)]">
                    <div className="flex items-center gap-1 text-[9px] text-secondary font-semibold uppercase">
                      <Clock className="w-3.5 h-3.5 text-red-500" /> Est. ETA (Sim)
                    </div>
                    <span className="font-bold text-xs mt-1 block" style={{ color: 'var(--text-primary)' }}>{selectedFacility.eta}</span>
                  </div>
                  <div className="bg-[var(--elevated-surface)] p-2.5 rounded-xl border border-[var(--border-color)]">
                    <div className="flex items-center gap-1 text-[9px] text-secondary font-semibold uppercase">
                      <Users className="w-3.5 h-3.5 text-blue-500" /> Capacity (Sim)
                    </div>
                    <span className={`font-bold text-xs mt-1 block ${selectedFacility.capacityStatus === 'critical' ? 'text-red-500 animate-pulse' : 'text-emerald-500'}`}>
                      {selectedFacility.availability}
                    </span>
                  </div>
                </div>

                <div className="text-xs flex flex-col gap-2 bg-[var(--elevated-surface)] p-3 rounded-xl border border-[var(--border-color)]">
                  <div className="flex justify-between items-center gap-2">
                    <span style={{ color: 'var(--text-secondary)' }}>Lead (Mock)</span>
                    <span className="font-semibold text-right" style={{ color: 'var(--text-primary)' }}>
                      {selectedFacility.doctorOnDuty || selectedFacility.officerOnDuty || 'On-Duty Dispatcher'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span style={{ color: 'var(--text-secondary)' }}>Schematic Dist.</span>
                    <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                      ~{schematicDistanceKm ?? selectedFacility.distance} km
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span style={{ color: 'var(--text-secondary)' }}>Facility Coords</span>
                    <span className="font-mono text-[11px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {selectedFacility.lat.toFixed(4)}, {selectedFacility.lng.toFixed(4)}
                    </span>
                  </div>
                  {selectedFacility.activeAmbulances > 0 && (
                    <div className="flex justify-between items-center">
                      <span style={{ color: 'var(--text-secondary)' }}>Sim. Ambulances</span>
                      <span className="font-semibold text-[#10B981]">{selectedFacility.activeAmbulances} units</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center">
                    <span style={{ color: 'var(--text-secondary)' }}>Sim. Crew</span>
                    <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>{selectedFacility.staffCount} officers</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    triggerQuickAction({
                      id: selectedFacility.type === 'Hospital' ? 'ambulance' : 'police',
                      label:
                        selectedFacility.type === 'Hospital'
                          ? `Simulated Dispatch: ${selectedFacility.name}`
                          : `Simulated Police Hub: ${selectedFacility.name}`,
                      number: `${selectedFacility.phone} (Simulated)`,
                    })
                  }
                  className="w-full bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-500 hover:to-orange-500 text-white font-bold py-2.5 rounded-xl text-center text-xs flex items-center justify-center gap-2 shadow-[0_4px_12px_rgba(239,68,68,0.2)] transition-all cursor-pointer"
                >
                  <Phone className="w-3.5 h-3.5 text-white" />
                  Trigger Simulated Dispatch ({selectedFacility.phone})
                </button>
              </div>
            ) : null}
          </GlassPanel>

          <GlassPanel className="flex flex-col gap-3 flex-1" padding="p-5">
            <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
              Simulated Ward Response Benchmarks
            </h3>
            <p className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
              Demo baseline minutes to target dispatch arrival by urban zone.
            </p>
            <div className="h-44 mt-3">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={responseTimeAnalytics} margin={{ top: 5, right: 5, left: -25, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)'} />
                  <XAxis dataKey="area" stroke="var(--text-secondary)" fontSize={9} tickLine={false} />
                  <YAxis stroke="var(--text-secondary)" fontSize={9} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      background: 'var(--bg-card)',
                      borderColor: 'var(--border-color)',
                      borderRadius: '8px',
                      fontSize: '10px'
                    }}
                  />
                  <Bar dataKey="ambulance" name="Ambulance (Sim min)" fill="#EF4444" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="police" name="Police (Sim min)" fill="#FF7A1A" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </GlassPanel>
        </div>
      </div>

      {/* QUICK DISPATCH ALERT CONFIRMATION MODAL */}
      <AnimatePresence>
        {activeAlert && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.6 }}
              exit={{ opacity: 0 }}
              onClick={() => setActiveAlert(null)}
              className="absolute inset-0 bg-[#07111f]"
            />

            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="glass-card relative max-w-md w-full p-6 z-10 shadow-2xl border border-[rgba(239,68,68,0.2)]"
            >
              <button
                onClick={() => setActiveAlert(null)}
                className="absolute top-4 right-4 text-secondary hover:text-primary transition-colors cursor-pointer"
                aria-label="Close dispatch modal"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-3.5 mb-4 text-red-500">
                <div className="w-12 h-12 rounded-full bg-[rgba(239,68,68,0.12)] flex items-center justify-center flex-shrink-0 animate-pulse">
                  <ShieldAlert className="w-6 h-6 text-red-500" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-red-500 uppercase tracking-widest">{activeAlert.title}</h4>
                  <span className="text-[10px] text-secondary">Simulated demo dispatch confirmation (no live call)</span>
                </div>
              </div>

              <p className="text-xs text-secondary leading-relaxed bg-[var(--elevated-surface)] p-3.5 rounded-xl border border-[var(--border-color)]">
                {activeAlert.desc}
              </p>

              <div className="flex justify-end gap-2 mt-5">
                <button
                  type="button"
                  onClick={() => setActiveAlert(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-[var(--border-color)] text-secondary cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDispatch}
                  className="bg-red-500 hover:bg-red-600 text-white font-bold px-5 py-2 rounded-xl text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Check className="w-4 h-4 text-white" /> Start Simulated Dispatch
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* RESET DEMO DATA CONFIRMATION MODAL */}
      <AnimatePresence>
        {showResetConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.6 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowResetConfirm(false)}
              className="absolute inset-0 bg-[#07111f]"
            />

            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="glass-card relative max-w-md w-full p-6 z-10 shadow-2xl border border-amber-500/25"
            >
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="absolute top-4 right-4 text-secondary hover:text-primary cursor-pointer"
                aria-label="Close reset dialog"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-full bg-amber-500/15 flex items-center justify-center text-amber-500">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                    Reset Demo Simulator Data?
                  </h4>
                  <span className="text-[11px] text-secondary">
                    Preserves all genuine user-created records
                  </span>
                </div>
              </div>

              <p className="text-xs text-secondary leading-relaxed bg-[var(--elevated-surface)] p-3.5 rounded-xl border border-[var(--border-color)]">
                This removes records generated by <strong>Run Emergency Simulation (Demo)</strong> in local browser storage and restores baseline mock seed items. Any reports, incidents, and dispatches you created will remain untouched.
              </p>

              {!permissions.canResetBackendDemo && (
                <div
                  role="status"
                  className="mt-3 p-3 rounded-xl border text-xs"
                  style={{
                    background: 'rgba(251, 191, 36, 0.1)',
                    borderColor: 'rgba(251, 191, 36, 0.35)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <strong className="text-amber-500">Backend SQLite Reset Restricted:</strong>{' '}
                  {permissions.resetDenialReason}
                </div>
              )}

              <div className="flex justify-end gap-2 mt-5">
                <button
                  type="button"
                  onClick={() => setShowResetConfirm(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-[var(--border-color)] text-secondary cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmReset}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-amber-500 hover:bg-amber-600 transition-colors cursor-pointer"
                >
                  {permissions.canResetBackendDemo ? 'Reset Local + Backend Demo Data' : 'Reset Local Simulator Only'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
