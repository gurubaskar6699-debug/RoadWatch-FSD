import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useTheme } from '../context/ThemeContext'
import { useRoadWatch } from '../context/RoadWatchContext'
import GlassPanel from '../components/ui/GlassPanel'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts'
import {
  PhoneCall, ShieldAlert, Shield, Radio, Search, Star,
  Compass, Phone, Check, X, Clock, Users, CheckCircle2
} from 'lucide-react'
import {
  emergencyQuickActions,
  emergencyFacilities,
  responseTimeAnalytics
} from '../data/mockData'

const FACILITY_COORDS = {
  1: { x: 400, y: 150, short: 'Apollo Trauma' },
  2: { x: 600, y: 350, short: "St. John's" },
  3: { x: 200, y: 150, short: 'Narayana Health' },
  4: { x: 600, y: 150, short: 'MG Road Police' },
  5: { x: 400, y: 350, short: 'Koramangala Police' },
}

const HAZARD_PIN = { x: 200, y: 350 }

export default function RoadSoS() {
  const { isDark } = useTheme()
  const { sosDispatches, triggerSosDispatch, clearSosDispatch } = useRoadWatch()
  const [selectedFacilityId, setSelectedFacilityId] = useState(1)
  const [activeCategory, setActiveCategory] = useState('All')
  const [searchTerm, setSearchTerm] = useState('')
  const [activeAlert, setActiveAlert] = useState(null)

  const selectedFacility = emergencyFacilities.find((f) => f.id === selectedFacilityId) || emergencyFacilities[0]

  const filteredFacilities = emergencyFacilities.filter((facility) => {
    const matchesCategory = activeCategory === 'All' || facility.type === activeCategory
    const matchesSearch =
      facility.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      facility.officerOnDuty?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      facility.doctorOnDuty?.toLowerCase().includes(searchTerm.toLowerCase())
    return matchesCategory && matchesSearch
  })

  const triggerQuickAction = (action) => {
    setActiveAlert({
      id: action.id,
      title: action.label,
      desc:
        action.id === 'alert'
          ? 'CIVIC INFRASTRUCTURE ALERTS: Broadcasting hazard zone coordinates to 14 connected vehicles within a 500m radius.'
          : `DISPATCH PROTOCOL INITIATED: Connected to ${action.number || 'Command Center'}. Emergency response team routed from ${selectedFacility.name}.`,
      number: action.number,
    })
  }

  const handleConfirmDispatch = () => {
    if (!activeAlert) return
    triggerSosDispatch({
      title: activeAlert.title,
      desc: activeAlert.desc,
      facilityName: selectedFacility?.name,
      number: activeAlert.number,
    })
    setActiveAlert(null)
  }

  const activeCoord = FACILITY_COORDS[selectedFacility.id] || FACILITY_COORDS[1]
  const routePath = `M ${activeCoord.x},${activeCoord.y} L ${activeCoord.x},${HAZARD_PIN.y} L ${HAZARD_PIN.x},${HAZARD_PIN.y}`

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.5 }}
      className="p-1 sm:p-2"
    >
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
          Emergency Dispatch <span style={{ color: 'var(--danger)' }}>RoadSoS</span>
          <span className="w-2.5 h-2.5 rounded-full bg-[var(--danger)] animate-ping inline-block" />
        </h1>
        <p className="text-sm mt-2" style={{ color: 'var(--text-secondary)' }}>
          Command dashboard for immediate response routing, trauma center occupancy, and police coordination.
        </p>
      </div>

      {/* Active Dispatches Banner */}
      {sosDispatches.length > 0 && (
        <div className="mb-5 flex flex-col gap-2">
          {sosDispatches.map((d) => (
            <div
              key={d.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl border border-red-500/30 bg-red-500/10"
            >
              <div className="flex items-center gap-3">
                <div className="pulse-dot" style={{ background: '#EF4444' }} />
                <div>
                  <p className="text-xs font-bold text-red-500 uppercase tracking-wider">
                    ACTIVE SOS: {d.title} • {d.time}
                  </p>
                  <p className="text-[11px] text-secondary">
                    Unit routed via {d.facilityName} (Channel {d.number})
                  </p>
                </div>
              </div>
              <button
                onClick={() => clearSosDispatch(d.id)}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-[11px] font-semibold bg-emerald-500/15 text-emerald-500 hover:bg-emerald-500/25 transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Mark Resolved
              </button>
            </div>
          ))}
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
            <h2 className="text-sm font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-primary)' }}>
              Nearest Responders
            </h2>

            <div className="relative">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search dispatch centers..."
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
              {filteredFacilities.map((facility) => (
                <button
                  key={facility.id}
                  onClick={() => setSelectedFacilityId(facility.id)}
                  className={`flex flex-col p-3 rounded-xl border transition-all duration-300 text-left border-l-4 cursor-pointer ${
                    selectedFacilityId === facility.id
                      ? isDark
                        ? 'bg-[rgba(239,68,68,0.08)] border-[rgba(239,68,68,0.3)] shadow-[0_0_15px_rgba(239,68,68,0.08)]'
                        : 'bg-[rgba(239,68,68,0.04)] border-[rgba(239,68,68,0.2)]'
                      : 'border-transparent hover:bg-[rgba(255,255,255,0.04)]'
                  }`}
                  style={{ borderLeftColor: facility.type === 'Hospital' ? '#3B82F6' : '#FF7A1A' }}
                >
                  <div className="flex justify-between items-start">
                    <span className="text-xs font-bold leading-snug max-w-[80%]" style={{ color: 'var(--text-primary)' }}>
                      {facility.name}
                    </span>
                    <span className="text-[10px] text-blue-500 font-semibold flex items-center gap-0.5">
                      <Clock className="w-2.5 h-2.5" /> {facility.eta}
                    </span>
                  </div>
                  <div className="flex justify-between items-center mt-2 text-[10px] text-secondary">
                    <span>{facility.type} • {facility.distance} km</span>
                    <span className={`font-semibold ${facility.capacityStatus === 'critical' ? 'text-red-500' : 'text-emerald-500'}`}>
                      {facility.availability}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </GlassPanel>
        </div>

        {/* CENTER COLUMN: Smart Vector Command Map */}
        <div className="xl:col-span-2 flex flex-col gap-4">
          <GlassPanel className="flex flex-col min-h-[420px] relative overflow-hidden" padding="p-0">
            <div className="absolute top-4 left-4 z-10 bg-[rgba(7,17,31,0.85)] backdrop-filter backdrop-blur-md px-3.5 py-2.5 rounded-xl border border-[rgba(56,189,248,0.15)] flex flex-col gap-1 pointer-events-none">
              <span className="text-[9px] uppercase font-bold text-red-500 tracking-wider">HUD Emergency Vector Map</span>
              <span className="text-[10px] text-white flex items-center gap-1.5 mt-0.5">
                <Compass className="w-3.5 h-3.5 text-red-500 animate-spin" />
                Route: {activeCoord.short} → Crash Event #203 ({selectedFacility.eta})
              </span>
            </div>

            <div className="flex-1 w-full bg-[#0a1424] relative flex items-center justify-center overflow-hidden">
              <div className="absolute w-[400px] h-[400px] border border-[rgba(56,189,248,0.06)] rounded-full animate-ping" style={{ animationDuration: '6s' }} />

              <svg viewBox="0 0 800 500" className="w-full h-full opacity-90" xmlns="http://www.w3.org/2000/svg">
                <defs>
                  <pattern id="cityGrid" width="40" height="40" patternUnits="userSpaceOnUse">
                    <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(56, 189, 248, 0.05)" strokeWidth="1" />
                  </pattern>
                </defs>
                <rect width="100%" height="100%" fill="url(#cityGrid)" />

                {/* Cyber Smart City Roads */}
                <g stroke="rgba(56, 189, 248, 0.15)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none">
                  <path d="M 50,150 L 750,150" />
                  <path d="M 50,350 L 750,350" />
                  <path d="M 200,50 L 200,450" />
                  <path d="M 600,50 L 600,450" />
                  <path d="M 400,50 L 400,450" />
                  <path d="M 100,50 L 700,450" stroke="rgba(255, 122, 26, 0.1)" strokeWidth="6" />
                </g>

                {/* Dynamic Animated Dispatch Route from Selected Facility */}
                <g fill="none" strokeLinecap="round">
                  <path
                    d={routePath}
                    stroke="#EF4444"
                    strokeWidth="3.5"
                    className="animate-route-dash"
                  />
                </g>

                {/* All 5 Interactive Facility Markers */}
                {emergencyFacilities.map((fac) => {
                  const pt = FACILITY_COORDS[fac.id]
                  if (!pt) return null
                  const isSelected = fac.id === selectedFacility.id
                  const pinColor = fac.type === 'Hospital' ? '#3B82F6' : '#FF7A1A'
                  return (
                    <g
                      key={fac.id}
                      className="cursor-pointer"
                      onClick={() => setSelectedFacilityId(fac.id)}
                    >
                      {isSelected && (
                        <circle cx={pt.x} cy={pt.y} r="22" fill="none" stroke={pinColor} strokeWidth="1.5" strokeDasharray="4 3" />
                      )}
                      <circle cx={pt.x} cy={pt.y} r={isSelected ? '15' : '12'} fill={`${pinColor}33`} stroke={pinColor} strokeWidth="2" />
                      <circle cx={pt.x} cy={pt.y} r="6" fill={pinColor} />
                      <text x={pt.x} y={pt.y - 22} fill={pinColor} fontSize="10" fontWeight={isSelected ? 'bold' : 'normal'} textAnchor="middle">
                        {pt.short}
                      </text>
                    </g>
                  )
                })}

                {/* Emergency Crash Event Pin */}
                <g>
                  <circle cx={HAZARD_PIN.x} cy={HAZARD_PIN.y} r="22" fill="rgba(239, 68, 68, 0.15)" className="animate-ping" style={{ animationDuration: '2s' }} />
                  <polygon points="200,332 216,360 184,360" fill="#EF4444" stroke="#FFFFFF" strokeWidth="1.5" />
                  <circle cx={HAZARD_PIN.x} cy={HAZARD_PIN.y + 2} r="2" fill="#FFFFFF" />
                  <text x={HAZARD_PIN.x} y={HAZARD_PIN.y + 28} fill="#EF4444" fontSize="11" fontWeight="bold" textAnchor="middle">CRASH EVENT #203</text>
                </g>
              </svg>

              <div className="absolute bottom-4 right-4 flex gap-2">
                <div className="bg-[rgba(7,17,31,0.8)] backdrop-filter backdrop-blur-md px-3 py-1.5 rounded-lg border border-[rgba(255,255,255,0.08)] flex gap-4 text-[10px] text-white">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded bg-[#3B82F6] inline-block" /> Hospital
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded bg-[#FF7A1A] inline-block" /> Police Station
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded bg-[#EF4444] inline-block animate-pulse" /> Live Hazard
                  </div>
                </div>
              </div>
            </div>
          </GlassPanel>
        </div>

        {/* RIGHT COLUMN */}
        <div className="xl:col-span-1 flex flex-col gap-4">
          <GlassPanel className="flex flex-col gap-3.5" padding="p-5">
            <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
              Operational Telemetry
            </h3>

            {selectedFacility ? (
              <div className="flex flex-col gap-3.5">
                <div className="flex items-start justify-between">
                  <div className="flex flex-col">
                    <span className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>{selectedFacility.name}</span>
                    <span className="text-[10px] mt-0.5 text-blue-500 font-semibold">{selectedFacility.type}</span>
                  </div>
                  <div className="flex items-center gap-1 bg-yellow-50 px-2 py-0.5 rounded border border-yellow-200">
                    <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                    <span className="text-[10px] text-amber-700 font-bold">{selectedFacility.rating}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  <div className="bg-[var(--elevated-surface)] p-2.5 rounded-xl border border-[var(--border-color)]">
                    <div className="flex items-center gap-1 text-[9px] text-secondary font-semibold uppercase">
                      <Clock className="w-3.5 h-3.5 text-red-500" /> ETA
                    </div>
                    <span className="font-bold text-xs mt-1 block" style={{ color: 'var(--text-primary)' }}>{selectedFacility.eta}</span>
                  </div>
                  <div className="bg-[var(--elevated-surface)] p-2.5 rounded-xl border border-[var(--border-color)]">
                    <div className="flex items-center gap-1 text-[9px] text-secondary font-semibold uppercase">
                      <Users className="w-3.5 h-3.5 text-blue-500" /> Availability
                    </div>
                    <span className={`font-bold text-xs mt-1 block ${selectedFacility.capacityStatus === 'critical' ? 'text-red-500 animate-pulse' : 'text-emerald-500'}`}>
                      {selectedFacility.availability}
                    </span>
                  </div>
                </div>

                <div className="text-xs flex flex-col gap-2 bg-[var(--elevated-surface)] p-3 rounded-xl border border-[var(--border-color)]">
                  <div className="flex justify-between items-center gap-2">
                    <span style={{ color: 'var(--text-secondary)' }}>Lead</span>
                    <span className="font-semibold text-right" style={{ color: 'var(--text-primary)' }}>
                      {selectedFacility.doctorOnDuty || selectedFacility.officerOnDuty || 'On-Duty dispatcher'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span style={{ color: 'var(--text-secondary)' }}>Distance</span>
                    <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>{selectedFacility.distance} km</span>
                  </div>
                  {selectedFacility.activeAmbulances > 0 && (
                    <div className="flex justify-between items-center">
                      <span style={{ color: 'var(--text-secondary)' }}>Available Ambulances</span>
                      <span className="font-semibold text-[#10B981]">{selectedFacility.activeAmbulances} units</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center">
                    <span style={{ color: 'var(--text-secondary)' }}>On-site Crew</span>
                    <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>{selectedFacility.staffCount} officers</span>
                  </div>
                </div>

                <div className="flex gap-2">
                  <a
                    href={`tel:${selectedFacility.phone}`}
                    className="flex-1 bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-500 hover:to-orange-500 text-white font-bold py-2.5 rounded-xl text-center text-xs flex items-center justify-center gap-2 shadow-[0_4px_12px_rgba(239,68,68,0.2)] transition-all"
                  >
                    <Phone className="w-3.5 h-3.5 text-white" /> Call {selectedFacility.phone}
                  </a>
                </div>
              </div>
            ) : null}
          </GlassPanel>

          <GlassPanel className="flex flex-col gap-3 flex-1" padding="p-5">
            <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
              Response Speed Ward Comparison
            </h3>
            <p className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
              Minutes to target dispatch arrival by urban zone.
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
                  <Bar dataKey="ambulance" name="Ambulance (m)" fill="#EF4444" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="police" name="Police (m)" fill="#FF7A1A" radius={[4, 4, 0, 0]} />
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
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-3.5 mb-4 text-red-500">
                <div className="w-12 h-12 rounded-full bg-[rgba(239,68,68,0.12)] flex items-center justify-center flex-shrink-0 animate-pulse">
                  <ShieldAlert className="w-6 h-6 text-red-500" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-red-500 uppercase tracking-widest">{activeAlert.title}</h4>
                  <span className="text-[10px] text-secondary">Broadcasting over secure encrypted civic channel...</span>
                </div>
              </div>

              <p className="text-xs text-secondary leading-relaxed bg-[var(--elevated-surface)] p-3.5 rounded-xl border border-[var(--border-color)]">
                {activeAlert.desc}
              </p>

              <div className="flex justify-end gap-2 mt-5">
                <button
                  onClick={handleConfirmDispatch}
                  className="bg-red-500 hover:bg-red-600 text-white font-bold px-5 py-2 rounded-xl text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Check className="w-4 h-4 text-white" /> Confirm Dispatch
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
