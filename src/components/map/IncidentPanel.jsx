import React from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useTheme } from '../../context/ThemeContext'
import StatusBadge from '../ui/StatusBadge'
import {
  X, MapPin, Clock, Users, Wrench, AlertTriangle, Navigation, CheckCircle2, FileText, Radio
} from 'lucide-react'

export default function IncidentPanel({ incident, onClose, onUpdateStatus, onEscalateToSos }) {
  const { isDark } = useTheme()
  const navigate = useNavigate()

  if (!incident) return null

  const handleEscalate = () => {
    if (onEscalateToSos) {
      onEscalateToSos(incident)
    }
    navigate('/roadsos', {
      state: {
        escalatedIncident: {
          id: incident.id,
          backendIncidentId: incident.backendIncidentId || null,
          linkedReportId: incident.linkedReportId || null,
          title: incident.title,
          area: incident.area || incident.title,
          description: incident.description || '',
          lat: incident.lat,
          lng: incident.lng,
          severity: incident.severity,
          type: incident.type,
        },
      },
    })
  }

  const severityColors = {
    critical: '#EF4444',
    high: '#FF7A1A',
    medium: '#FBBF24',
    low: '#10B981',
  }

  const repairSteps = [
    { label: 'Reported', completed: true, time: incident.reportedAt },
    { label: 'Team Assigned', completed: incident.status !== 'active' || Boolean(incident.repairTeam), time: '10 min later' },
    { label: 'In Progress', completed: incident.status === 'repair_in_progress' || incident.status === 'completed', time: 'Ongoing' },
    { label: 'Completed', completed: incident.status === 'completed', time: incident.status === 'completed' ? 'Verified' : 'Pending' },
  ]

  return (
    <AnimatePresence>
      <motion.div
        initial={{ x: 40, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: 40, opacity: 0 }}
        transition={{ duration: 0.4, ease: [0.4, 0, 0.2, 1] }}
        className="h-full overflow-y-auto"
        style={{
          background: isDark ? 'rgba(15, 23, 42, 0.95)' : 'rgba(255,255,255,0.95)',
          backdropFilter: 'blur(20px)',
          borderLeft: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.1)' : 'rgba(0,0,0,0.06)'}`,
        }}
      >
        {/* Header */}
        <div className="p-5 border-b" style={{ borderColor: 'var(--border-color)' }}>
          <div className="flex items-start justify-between mb-3 gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <StatusBadge status={incident.severity} size="md" />
              <StatusBadge status={incident.status} size="sm" />
            </div>
            <motion.button
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              onClick={onClose}
              className="w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer"
              style={{
                background: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)',
                color: 'var(--text-secondary)',
              }}
              aria-label="Close panel"
            >
              <X className="w-4 h-4" />
            </motion.button>
          </div>
          <h3 className="text-lg font-bold mb-1" style={{ color: 'var(--text-primary)' }}>
            {incident.title}
          </h3>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            {incident.description}
          </p>
          {incident.sosStage && (
            <div className="mt-3 px-3 py-2 rounded-xl border border-red-500/25 bg-red-500/10 flex items-center gap-2">
              <Radio className="w-3.5 h-3.5 text-red-500 flex-shrink-0" />
              <span className="text-xs font-semibold text-red-500">
                SOS Stage: {incident.sosStage}
              </span>
            </div>
          )}
        </div>

        {/* Details */}
        <div className="p-5 space-y-4">
          <DetailRow icon={MapPin} label="Location" value={`${incident.lat.toFixed(4)}, ${incident.lng.toFixed(4)}`} color="#3B82F6" isDark={isDark} />
          <DetailRow icon={Clock} label="Reported" value={incident.reportedAt} color="#FF7A1A" isDark={isDark} />
          <DetailRow icon={Users} label="Reporter" value={incident.reporter} color="#8B5CF6" isDark={isDark} />
          <DetailRow icon={Wrench} label="Repair Team" value={incident.repairTeam} color="#10B981" isDark={isDark} />
          <DetailRow icon={Navigation} label="ETA" value={incident.eta} color="#FBBF24" isDark={isDark} />
          {incident.linkedReportId && (
            <DetailRow icon={FileText} label="Linked Report" value={incident.linkedReportId} color="#38BDF8" isDark={isDark} />
          )}
        </div>

        {/* Severity Meter */}
        <div className="px-5 pb-4">
          <div className="p-4 rounded-xl" style={{
            background: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)',
            border: `1px solid ${isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)'}`,
          }}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                Severity Level
              </span>
              <span className="text-sm font-bold" style={{ color: severityColors[incident.severity] }}>
                {incident.severity.toUpperCase()}
              </span>
            </div>
            <div className="h-2 rounded-full overflow-hidden" style={{
              background: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)',
            }}>
              <motion.div
                className="h-full rounded-full"
                style={{ background: severityColors[incident.severity] }}
                initial={{ width: 0 }}
                animate={{
                  width: incident.severity === 'critical' ? '95%'
                    : incident.severity === 'high' ? '75%'
                    : incident.severity === 'medium' ? '50%'
                    : '25%'
                }}
                transition={{ duration: 1, ease: [0.4, 0, 0.2, 1] }}
              />
            </div>
          </div>
        </div>

        {/* Repair Timeline */}
        <div className="px-5 pb-5">
          <h4 className="text-sm font-semibold mb-3" style={{ color: 'var(--text-primary)' }}>
            Repair Timeline
          </h4>
          <div className="space-y-0">
            {repairSteps.map((step, i) => (
              <div key={i} className="flex items-start gap-3 pb-4 last:pb-0">
                <div className="flex flex-col items-center">
                  <div
                    className="w-3 h-3 rounded-full flex-shrink-0"
                    style={{
                      background: step.completed ? '#10B981' : isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)',
                      boxShadow: step.completed ? '0 0 8px rgba(16, 185, 129, 0.4)' : 'none',
                    }}
                  />
                  {i < repairSteps.length - 1 && (
                    <div className="w-0.5 h-8 mt-1" style={{
                      background: step.completed
                        ? '#10B981'
                        : isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)',
                    }} />
                  )}
                </div>
                <div className="-mt-0.5">
                  <p className="text-sm font-medium" style={{
                    color: step.completed ? 'var(--text-primary)' : 'var(--text-secondary)',
                  }}>
                    {step.label}
                  </p>
                  <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>{step.time}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Interactive Actions */}
        <div className="px-5 pb-5 flex flex-col gap-2">
          {onUpdateStatus && incident.status !== 'completed' && (
            <button
              onClick={() =>
                onUpdateStatus(
                  incident.id,
                  incident.status === 'repair_in_progress' ? 'completed' : 'repair_in_progress'
                )
              }
              className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-2 transition-all cursor-pointer"
              style={{
                background: incident.status === 'repair_in_progress'
                  ? 'linear-gradient(135deg, #059669, #10B981)'
                  : 'linear-gradient(135deg, #2563EB, #3B82F6)',
              }}
            >
              <CheckCircle2 className="w-4 h-4" />
              {incident.status === 'repair_in_progress' ? 'Mark Repair Completed' : 'Dispatch Repair Crew'}
            </button>
          )}
          <button
            type="button"
            onClick={handleEscalate}
            className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 border transition-colors cursor-pointer"
            style={{
              borderColor: 'rgba(239, 68, 68, 0.3)',
              background: 'rgba(239, 68, 68, 0.08)',
              color: '#EF4444',
            }}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            Escalate to RoadSoS Dispatch
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  )
}

function DetailRow({ icon: Icon, label, value, color, isDark }) {
  return (
    <div className="flex items-center gap-3">
      <div
        className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0"
        style={{ background: `${color}15`, color }}
      >
        <Icon className="w-4 h-4" />
      </div>
      <div>
        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>{label}</p>
        <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{value}</p>
      </div>
    </div>
  )
}
