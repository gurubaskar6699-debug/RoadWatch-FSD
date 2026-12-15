import React, { useState, useMemo, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useTheme } from '../context/ThemeContext'
import { useRoadWatch } from '../context/RoadWatchContext'
import { useEmergencyData } from '../hooks/useEmergencyData'
import MapView from '../components/map/MapView'
import IncidentPanel from '../components/map/IncidentPanel'
import MapFilters from '../components/map/MapFilters'
import RouteDetails from '../components/emergency/RouteDetails'
import GlassPanel from '../components/ui/GlassPanel'
import { trafficDensity } from '../data/mockData'
import { Activity, MapPin, AlertTriangle, Zap, Plus, X, Check, Building2 } from 'lucide-react'

const ZONE_PRESETS = [
  { name: 'MG Road Junction', lat: 12.9716, lng: 77.5946 },
  { name: 'Indiranagar 100ft Rd', lat: 12.9784, lng: 77.6408 },
  { name: 'Koramangala 4th Block', lat: 12.9352, lng: 77.6245 },
  { name: 'Whitefield Main Rd', lat: 12.9698, lng: 77.7500 },
  { name: 'Silk Board Flyover', lat: 12.9177, lng: 77.6238 },
  { name: 'Marathahalli Bridge', lat: 12.9563, lng: 77.7015 },
]

export default function LiveRoadMap() {
  const { isDark } = useTheme()
  const { incidents, addReport, updateIncidentStatus, escalateIncidentToSos } = useRoadWatch()
  const [selectedIncidentId, setSelectedIncidentId] = useState(null)
  const [severityFilter, setSeverityFilter] = useState('all')
  const [typeFilter, setTypeFilter] = useState('all')
  const [showModal, setShowModal] = useState(false)
  const [formState, setFormState] = useState({
    area: ZONE_PRESETS[0].name,
    issueType: 'Pothole Cluster',
    severity: 'high',
    description: '',
    contractor: 'RoadTech Solutions',
  })

  const filteredIncidents = useMemo(() => {
    return incidents.filter((inc) => {
      if (severityFilter !== 'all' && inc.severity !== severityFilter) return false
      if (typeFilter !== 'all' && inc.type !== typeFilter) return false
      return true
    })
  }, [incidents, severityFilter, typeFilter])

  const selectedIncident = useMemo(
    () => incidents.find((i) => i.id === selectedIncidentId) || null,
    [incidents, selectedIncidentId]
  )

  const emergency = useEmergencyData()
  const [submittingIncident, setSubmittingIncident] = useState(false)
  const [modalError, setModalError] = useState('')
  const [mapNotice, setMapNotice] = useState(null)

  const activeMapFocusIncident = useMemo(() => {
    if (selectedIncident) return selectedIncident
    return (
      filteredIncidents.find((i) => i.type === 'road_accident') ||
      filteredIncidents[0] ||
      emergency.incidents[0] ||
      null
    )
  }, [selectedIncident, filteredIncidents, emergency.incidents])

  const selectedBackendFacility = useMemo(() => {
    const recs = emergency.nearbyData?.recommendations || []
    return recs.find((r) => r.facility.id === emergency.selectedFacilityId)?.facility || recs[0]?.facility || null
  }, [emergency.nearbyData, emergency.selectedFacilityId])

  useEffect(() => {
    const focusLat = activeMapFocusIncident?.latitude ?? activeMapFocusIncident?.lat
    const focusLng = activeMapFocusIncident?.longitude ?? activeMapFocusIncident?.lng
    if (typeof focusLat !== 'number' || typeof focusLng !== 'number') return
    if (emergency.backendStatus !== 'connected') return
    emergency.fetchNearbyFacilities(focusLat, focusLng)
  }, [activeMapFocusIncident?.id, emergency.backendStatus])

  useEffect(() => {
    const focusLat = activeMapFocusIncident?.latitude ?? activeMapFocusIncident?.lat
    const focusLng = activeMapFocusIncident?.longitude ?? activeMapFocusIncident?.lng
    if (typeof focusLat !== 'number' || typeof focusLng !== 'number') return
    if (!selectedBackendFacility || emergency.backendStatus !== 'connected') return
    emergency.fetchRouteEstimate(
      focusLat,
      focusLng,
      selectedBackendFacility.latitude,
      selectedBackendFacility.longitude
    )
  }, [activeMapFocusIncident?.id, selectedBackendFacility?.id, emergency.backendStatus])

  const accidentOverlayIncidents = useMemo(() => {
    const localAccidents = filteredIncidents.filter(
      (i) => i.type === 'road_accident' || i.severity === 'critical'
    )
    return [...localAccidents, ...emergency.incidents]
  }, [filteredIncidents, emergency.incidents])

  const stats = {
    total: filteredIncidents.length,
    critical: filteredIncidents.filter((i) => i.severity === 'critical').length,
    active: filteredIncidents.filter((i) => i.status === 'active' || i.status === 'escalated' || i.status === 'dispatched').length,
    repairing: filteredIncidents.filter((i) => i.status === 'repair_in_progress').length,
  }

  const handleSubmitIncident = async (e) => {
    e.preventDefault()
    if (submittingIncident) return
    setModalError('')

    const desc = formState.description.trim()
    if (!formState.area.trim() || desc.length < 5) {
      setModalError('Please enter at least 5 characters describing the road incident.')
      return
    }

    const preset = ZONE_PRESETS.find((z) => z.name === formState.area)
    const lat = preset?.lat ?? 12.9716
    const lng = preset?.lng ?? 77.5946
    const severityToInjury = {
      critical: 'severe',
      high: 'moderate',
      medium: 'minor',
      low: 'none',
    }
    const issueToBackendType = {
      'Road Accident': 'collision',
      'Pothole Cluster': 'road_debris',
      'Surface Damage': 'road_debris',
      Waterlogging: 'road_debris',
      'Traffic Hazard': 'other',
    }

    setSubmittingIncident(true)
    try {
      if (emergency.backendStatus === 'connected') {
        const res = await emergency.submitBackendIncident({
          incident_type: issueToBackendType[formState.issueType] || 'collision',
          latitude: lat,
          longitude: lng,
          location_label: formState.area,
          description: desc,
          reported_injury_severity: severityToInjury[formState.severity] || 'unknown',
          people_involved: 1,
          road_blockage: 'partial_lane',
          immediate_hazards: [],
          is_simulated: false,
          auto_assess_priority: true,
        })

        if (!res.ok && !res.isNetworkError) {
          setModalError(res.error || 'Backend validation rejected incident.')
          return
        }

        if (res.ok && res.incident) {
          const rep = addReport({
            area: formState.area,
            issueType: formState.issueType,
            severity: formState.severity,
            description: desc,
            contractor: formState.contractor,
            reporter: 'Live Map Command',
            lat,
            lng,
            incidentId: res.incident.id,
            backendIncidentId: res.incident.id,
            backendPriority: res.incident.priority,
          })
          setSelectedIncidentId(rep.linkedIncidentId)
          setMapNotice({
            type: 'info',
            text: `Persisted incident ${res.incident.id} to backend SQLite (Priority: ${res.incident.priority}) and synced report ${rep.id}.`,
          })
          setFormState((prev) => ({ ...prev, description: '' }))
          setShowModal(false)
          return
        }
      }

      const rep = addReport({
        area: formState.area,
        issueType: formState.issueType,
        severity: formState.severity,
        description: desc,
        contractor: formState.contractor,
        reporter: 'Live Map Command',
        lat,
        lng,
      })
      setSelectedIncidentId(rep.linkedIncidentId)
      setMapNotice({
        type: 'warning',
        text: `Backend offline — incident ${rep.linkedIncidentId} recorded in LocalStorage demonstration fallback only.`,
      })
      setFormState((prev) => ({ ...prev, description: '' }))
      setShowModal(false)
    } finally {
      setSubmittingIncident(false)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
    >
      {/* Header */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-2xl sm:text-3xl font-bold"
            style={{ color: 'var(--text-primary)' }}
          >
            Live Road <span style={{ color: 'var(--accent-orange)' }}>Map</span>
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-sm mt-2"
            style={{ color: 'var(--text-secondary)' }}
          >
            Smart-city road monitoring command center — real-time incident tracking
          </motion.p>
        </div>

        <button
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white shadow-md transition-transform hover:scale-[1.02] cursor-pointer self-start sm:self-auto"
          style={{ background: 'linear-gradient(135deg, #FF6B00, #FF7A1A)' }}
        >
          <Plus className="w-4 h-4" />
          Report Road Incident
        </button>
      </div>

      {/* Map Feedback Notice */}
      {mapNotice && (
        <div
          className="mb-4 px-4 py-3 rounded-xl border text-xs flex items-center justify-between gap-3"
          style={{
            background: mapNotice.type === 'warning' ? 'rgba(251, 191, 36, 0.1)' : 'rgba(16, 185, 129, 0.1)',
            borderColor: mapNotice.type === 'warning' ? 'rgba(251, 191, 36, 0.35)' : 'rgba(16, 185, 129, 0.35)',
            color: mapNotice.type === 'warning' ? '#D97706' : '#10B981',
          }}
        >
          <span>{mapNotice.text}</span>
          <button type="button" onClick={() => setMapNotice(null)} className="cursor-pointer" aria-label="Dismiss map notice">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Quick Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
        {[
          { icon: MapPin, label: 'Total Incidents', value: stats.total, color: '#3B82F6' },
          { icon: AlertTriangle, label: 'Critical', value: stats.critical, color: '#EF4444' },
          { icon: Activity, label: 'Active', value: stats.active, color: '#FF7A1A' },
          { icon: Zap, label: 'Repairing', value: stats.repairing, color: '#10B981' },
        ].map((s, i) => (
          <motion.div
            key={s.label}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
            className="glass-card p-4 flex items-center gap-3"
          >
            <div
              className="w-9 h-9 rounded-lg flex items-center justify-center"
              style={{ background: `${s.color}15`, color: s.color }}
            >
              <s.icon className="w-4 h-4" />
            </div>
            <div>
              <p className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>{s.value}</p>
              <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>{s.label}</p>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Filters */}
      <div className="mb-5">
        <MapFilters
          activeFilter={severityFilter}
          onFilterChange={setSeverityFilter}
          activeType={typeFilter}
          onTypeChange={setTypeFilter}
        />
      </div>

      {/* Map + Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
        <div className={`${selectedIncident ? 'lg:col-span-3' : 'lg:col-span-4'}`}>
          <MapView
            incidents={filteredIncidents}
            selectedIncident={selectedIncident}
            onSelectIncident={(inc) => setSelectedIncidentId(inc.id)}
          />
        </div>

        {selectedIncident && (
          <div className="lg:col-span-1">
            <div className="glass-card no-hover-lift overflow-hidden h-full" style={{ minHeight: '600px' }}>
              <IncidentPanel
                incident={selectedIncident}
                onClose={() => setSelectedIncidentId(null)}
                onUpdateStatus={updateIncidentStatus}
                onEscalateToSos={escalateIncidentToSos}
              />
            </div>
          </div>
        )}
      </div>

      {/* OpenStreetMap Accident, Care Facility & Recommended Route Overlay */}
      <div className="mt-5 space-y-3">
        <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <Building2 size={16} className="text-emerald-500" />
              OpenStreetMap Accident & Facility Route Overlay
            </h3>
            <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              Displays accident markers (orange), selected incident (red), nearby sample care facilities (blue/green), and OSRM road route.
            </p>
          </div>
          {emergency.nearbyData?.recommendations?.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {emergency.nearbyData.recommendations.slice(0, 4).map((rec) => {
                const fac = rec.facility
                const active = selectedBackendFacility?.id === fac.id
                return (
                  <button
                    key={fac.id}
                    type="button"
                    onClick={() => emergency.setSelectedFacilityId(fac.id)}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer"
                    style={{
                      background: active ? 'rgba(16, 185, 129, 0.14)' : 'var(--elevated-surface)',
                      color: active ? '#10B981' : 'var(--text-secondary)',
                      borderColor: active ? '#10B981' : 'var(--border-color)',
                    }}
                  >
                    {fac.name.split(' ')[0]} {rec.road_distance_km != null ? `(${rec.road_distance_km} km)` : '(Ref)'}
                  </button>
                )
              })}
            </div>
          )}
        </div>

        <RouteDetails
          incident={activeMapFocusIncident}
          facility={selectedBackendFacility}
          routeEstimate={emergency.routeEstimate}
          loading={emergency.loading.route}
          extraIncidents={accidentOverlayIncidents}
          extraFacilities={emergency.nearbyData?.recommendations || []}
          onRefreshRoute={() => {
            const fLat = activeMapFocusIncident?.latitude ?? activeMapFocusIncident?.lat
            const fLng = activeMapFocusIncident?.longitude ?? activeMapFocusIncident?.lng
            if (selectedBackendFacility && typeof fLat === 'number' && typeof fLng === 'number') {
              emergency.fetchRouteEstimate(fLat, fLng, selectedBackendFacility.latitude, selectedBackendFacility.longitude)
            }
          }}
          heightClass="h-80"
        />
      </div>

      {/* Traffic Density */}
      <div className="mt-5">
        <GlassPanel>
          <h3 className="text-lg font-bold mb-4" style={{ color: 'var(--text-primary)' }}>
            Traffic Density Monitor
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {trafficDensity.map((td, i) => {
              const densityColor =
                td.density >= 90 ? '#EF4444' : td.density >= 75 ? '#FF7A1A' : td.density >= 60 ? '#FBBF24' : '#10B981'
              return (
                <motion.div
                  key={td.area}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.08 }}
                  className="flex items-center justify-between p-3 rounded-xl"
                  style={{
                    background: isDark ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.02)',
                    border: `1px solid ${isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)'}`,
                  }}
                >
                  <div>
                    <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{td.area}</p>
                    <p className="text-xs capitalize" style={{ color: 'var(--text-secondary)' }}>{td.trend}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-lg font-bold" style={{ color: densityColor }}>{td.density}%</span>
                    {td.density >= 90 && (
                      <div className="flex justify-end mt-1">
                        <div className="pulse-dot" style={{ background: '#EF4444' }} />
                      </div>
                    )}
                  </div>
                </motion.div>
              )
            })}
          </div>
        </GlassPanel>
      </div>

      {/* Report Incident Modal */}
      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.6 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowModal(false)}
              className="absolute inset-0 bg-[#07111f]"
            />
            <motion.form
              onSubmit={handleSubmitIncident}
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="glass-card relative max-w-md w-full p-6 z-10 flex flex-col gap-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-primary">Log New Road Incident</h3>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="text-secondary hover:text-primary"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-secondary">Corridor / Zone</label>
                <select
                  value={formState.area}
                  onChange={(e) => setFormState({ ...formState, area: e.target.value })}
                  className="bg-[var(--bg-main)] px-3 py-2 rounded-xl border border-[var(--border-color)] text-xs text-primary"
                >
                  {ZONE_PRESETS.map((z) => (
                    <option key={z.name} value={z.name}>{z.name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-secondary">Defect Type</label>
                  <select
                    value={formState.issueType}
                    onChange={(e) => setFormState({ ...formState, issueType: e.target.value })}
                    className="bg-[var(--bg-main)] px-3 py-2 rounded-xl border border-[var(--border-color)] text-xs text-primary"
                  >
                    <option value="Road Accident">Road Accident</option>
                    <option value="Pothole Cluster">Pothole Cluster</option>
                    <option value="Surface Damage">Surface Damage</option>
                    <option value="Waterlogging">Waterlogging</option>
                    <option value="Traffic Hazard">Traffic Hazard</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-secondary">Severity</label>
                  <select
                    value={formState.severity}
                    onChange={(e) => setFormState({ ...formState, severity: e.target.value })}
                    className="bg-[var(--bg-main)] px-3 py-2 rounded-xl border border-[var(--border-color)] text-xs text-primary"
                  >
                    <option value="critical">Critical</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-secondary">Description</label>
                <textarea
                  required
                  rows={3}
                  value={formState.description}
                  onChange={(e) => setFormState({ ...formState, description: e.target.value })}
                  placeholder="Describe lane impact, depth, or traffic hazard..."
                  className="bg-[var(--bg-main)] px-3 py-2 rounded-xl border border-[var(--border-color)] text-xs text-primary resize-none"
                />
              </div>

              {modalError && (
                <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-500">
                  {modalError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-[var(--border-color)] text-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingIncident}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 disabled:opacity-50"
                  style={{ background: 'linear-gradient(135deg, #FF6B00, #FF7A1A)' }}
                >
                  <Check className="w-4 h-4" /> {submittingIncident ? 'Saving...' : 'Pin to Map & Log Report'}
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
