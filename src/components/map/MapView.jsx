import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useTheme } from '../../context/ThemeContext'
import StatusBadge from '../ui/StatusBadge'
import { MapPin, Navigation, Clock, Users, Wrench, ChevronRight, X } from 'lucide-react'

export default function MapView({ incidents, selectedIncident, onSelectIncident }) {
  const { isDark } = useTheme()

  const severityColors = {
    critical: '#EF4444',
    high: '#FF7A1A',
    medium: '#FBBF24',
    low: '#10B981',
  }

  // Map Bengaluru lat/lng bounds to percentage coordinates so filtered markers stay anchored
  const projectCoords = (lat, lng, fallbackIdx) => {
    if (typeof lat !== 'number' || typeof lng !== 'number') {
      return { left: `${20 + (fallbackIdx % 6) * 12}%`, top: `${25 + (fallbackIdx % 4) * 15}%` }
    }
    const minLat = 12.895
    const maxLat = 13.000
    const minLng = 77.530
    const maxLng = 77.770
    const xPct = Math.min(88, Math.max(12, ((lng - minLng) / (maxLng - minLng)) * 76 + 12))
    const yPct = Math.min(84, Math.max(16, (1 - (lat - minLat) / (maxLat - minLat)) * 68 + 16))
    return { left: `${xPct.toFixed(1)}%`, top: `${yPct.toFixed(1)}%` }
  }

  // Simulated map grid
  const gridSize = 20
  const gridLines = Array.from({ length: gridSize + 1 }, (_, i) => i)

  return (
    <div
      className="relative w-full rounded-2xl overflow-hidden"
      style={{
        background: isDark
          ? 'linear-gradient(135deg, #0a1628 0%, #0d1f3c 50%, #071522 100%)'
          : 'linear-gradient(135deg, #e8f0fe 0%, #f0f4f8 50%, #e4ecf5 100%)',
        minHeight: '600px',
        border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.1)' : 'rgba(0,0,0,0.08)'}`,
      }}
    >
      {/* Grid Overlay */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ opacity: 0.15 }}>
        {gridLines.map(i => (
          <React.Fragment key={i}>
            <line
              x1={`${(i / gridSize) * 100}%`} y1="0"
              x2={`${(i / gridSize) * 100}%`} y2="100%"
              stroke={isDark ? '#38BDF8' : '#2563EB'}
              strokeWidth="0.5"
            />
            <line
              x1="0" y1={`${(i / gridSize) * 100}%`}
              x2="100%" y2={`${(i / gridSize) * 100}%`}
              stroke={isDark ? '#38BDF8' : '#2563EB'}
              strokeWidth="0.5"
            />
          </React.Fragment>
        ))}
      </svg>

      {/* Simulated road network */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ opacity: 0.3 }}>
        <line x1="10%" y1="30%" x2="90%" y2="30%" stroke={isDark ? '#38BDF8' : '#2563EB'} strokeWidth="2" strokeDasharray="8 4" />
        <line x1="10%" y1="60%" x2="90%" y2="60%" stroke={isDark ? '#38BDF8' : '#2563EB'} strokeWidth="2" strokeDasharray="8 4" />
        <line x1="25%" y1="10%" x2="25%" y2="90%" stroke={isDark ? '#38BDF8' : '#2563EB'} strokeWidth="2" strokeDasharray="8 4" />
        <line x1="55%" y1="10%" x2="55%" y2="90%" stroke={isDark ? '#38BDF8' : '#2563EB'} strokeWidth="2" strokeDasharray="8 4" />
        <line x1="80%" y1="15%" x2="80%" y2="85%" stroke={isDark ? '#38BDF8' : '#2563EB'} strokeWidth="1.5" strokeDasharray="6 3" />
        <line x1="15%" y1="80%" x2="85%" y2="20%" stroke={isDark ? '#38BDF8' : '#2563EB'} strokeWidth="1" strokeDasharray="4 4" opacity="0.5" />
        {/* Ring road */}
        <ellipse cx="50%" cy="50%" rx="35%" ry="30%" fill="none" stroke={isDark ? '#38BDF8' : '#2563EB'} strokeWidth="1.5" strokeDasharray="10 5" opacity="0.4" />
      </svg>

      {/* Heatmap-style zones */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute rounded-full blur-3xl" style={{
          left: '20%', top: '25%', width: '120px', height: '120px',
          background: 'rgba(239, 68, 68, 0.15)',
        }} />
        <div className="absolute rounded-full blur-3xl" style={{
          left: '60%', top: '40%', width: '100px', height: '100px',
          background: 'rgba(255, 122, 26, 0.12)',
        }} />
        <div className="absolute rounded-full blur-3xl" style={{
          left: '40%', top: '65%', width: '90px', height: '90px',
          background: 'rgba(251, 191, 36, 0.1)',
        }} />
        <div className="absolute rounded-full blur-3xl" style={{
          left: '75%', top: '20%', width: '110px', height: '110px',
          background: 'rgba(239, 68, 68, 0.18)',
        }} />
      </div>

      {/* Incident Markers */}
      {incidents.map((incident, i) => {
        const pos = projectCoords(incident.lat, incident.lng, i)
        const color = severityColors[incident.severity] || '#3B82F6'
        const isSelected = selectedIncident?.id === incident.id

        return (
          <div
            key={incident.id}
            className="absolute z-10 -translate-x-1/2 -translate-y-1/2"
            style={{ left: pos.left, top: pos.top }}
          >
            {/* Pulse ring */}
            <motion.div
              className="absolute inset-0 rounded-full pointer-events-none"
              style={{ background: color, opacity: 0.2 }}
              animate={{ scale: [1, 2.2], opacity: [0.3, 0] }}
              transition={{ duration: 2, repeat: Infinity, ease: 'easeOut' }}
            />
            <button
              type="button"
              className="relative group cursor-pointer focus:outline-none"
              onClick={() => onSelectIncident(incident)}
              aria-label={`Incident: ${incident.title}`}
            >
              {/* Marker */}
              <div
                className={`relative w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 ${
                  isSelected ? 'ring-2 ring-white scale-125' : ''
                }`}
                style={{
                  background: color,
                  boxShadow: `0 0 20px ${color}60`,
                }}
              >
                <MapPin className="w-5 h-5 text-white" />
              </div>
              {/* Label on hover */}
              <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none z-30">
                <div className="px-3 py-1.5 rounded-lg text-xs font-medium"
                  style={{
                    background: isDark ? 'rgba(15, 23, 42, 0.95)' : 'rgba(255,255,255,0.95)',
                    color: 'var(--text-primary)',
                    border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.15)' : 'rgba(0,0,0,0.08)'}`,
                    boxShadow: 'var(--shadow-lg)',
                  }}
                >
                  {incident.title}
                </div>
              </div>
            </button>
          </div>
        )
      })}

      {/* Map Controls Overlay */}
      <div className="absolute top-3 left-3 sm:top-4 sm:left-4 flex flex-col gap-2 z-20">
        <div
          className="px-2.5 py-1.5 sm:px-4 sm:py-2 rounded-xl text-[10px] sm:text-xs font-bold flex items-center gap-1.5 sm:gap-2"
          style={{
            background: isDark ? 'rgba(15, 23, 42, 0.9)' : 'rgba(255,255,255,0.9)',
            backdropFilter: 'blur(12px)',
            border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.15)' : 'rgba(0,0,0,0.08)'}`,
            color: 'var(--text-primary)',
          }}
        >
          <Navigation className="w-3 h-3 sm:w-3.5 sm:h-3.5" style={{ color: 'var(--accent-orange)' }} />
          BENGALURU METRO AREA
        </div>
      </div>

      {/* Legend */}
      <div
        className="absolute bottom-4 left-4 flex flex-wrap gap-3 z-20 p-3 rounded-xl"
        style={{
          background: isDark ? 'rgba(15, 23, 42, 0.9)' : 'rgba(255,255,255,0.9)',
          backdropFilter: 'blur(12px)',
          border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.1)' : 'rgba(0,0,0,0.06)'}`,
        }}
      >
        {Object.entries(severityColors).map(([level, color]) => (
          <div key={level} className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full" style={{ background: color }} />
            <span className="text-[11px] font-medium capitalize" style={{ color: 'var(--text-secondary)' }}>
              {level}
            </span>
          </div>
        ))}
      </div>

      {/* Live indicator */}
      <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-20">
        <div
          className="px-2.5 py-1.5 sm:px-3 sm:py-1.5 rounded-xl text-[10px] sm:text-xs font-bold flex items-center gap-1.5 sm:gap-2"
          style={{
            background: 'rgba(239, 68, 68, 0.15)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            color: '#EF4444',
          }}
        >
          <div className="pulse-dot" style={{ background: '#EF4444' }} />
          LIVE MONITORING
        </div>
      </div>
    </div>
  )
}
