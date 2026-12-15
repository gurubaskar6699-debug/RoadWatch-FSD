import React from 'react'
import { motion } from 'framer-motion'
import { staggerContainer, staggerItem } from '../animations/variants'
import StatCard from '../components/ui/StatCard'
import IncidentAreaChart from '../components/charts/IncidentAreaChart'
import DistributionDonut from '../components/charts/DistributionDonut'
import SafetyLineChart from '../components/charts/SafetyLineChart'
import HighRiskZones from '../components/dashboard/HighRiskZones'
import ActivityTimeline from '../components/dashboard/ActivityTimeline'
import LiveAlertFeed from '../components/dashboard/LiveAlertFeed'
import {
  dashboardStats,
  monthlyIncidents,
  areaDistribution,
  highRiskZones,
  safetyMetrics,
} from '../data/mockData'
import { useRoadWatch } from '../context/RoadWatchContext'
import { useEmergencyData } from '../hooks/useEmergencyData'
import { responseTimeAnalytics } from '../data/mockData'
import { Siren, ShieldAlert, Ambulance, HeartPulse, Clock } from 'lucide-react'

export default function Dashboard() {
  const { activities, alerts, incidents, reports, sosDispatches } = useRoadWatch()
  const emergency = useEmergencyData()

  const accidentReportsCount =
    reports.filter((r) => String(r.issueType || '').toLowerCase().includes('accident')).length +
    emergency.incidents.length
  const highPriorityCount =
    incidents.filter((i) => i.severity === 'critical' || i.severity === 'high').length +
    emergency.incidents.filter((i) => i.priority === 'CRITICAL' || i.priority === 'HIGH').length
  const activeDispatchCount =
    sosDispatches.filter((d) => d.status !== 'resolved').length +
    emergency.dispatches.filter((d) => d.status !== 'resolved').length
  const handoverCompletedCount =
    sosDispatches.filter((d) => d.currentStage === 'Hospital Handover' || d.currentStage === 'Resolved').length +
    emergency.dispatches.filter((d) => d.current_stage === 'Hospital Handover' || d.current_stage === 'Resolved').length
  const estimatedResponseAvg = (() => {
    const backendDurations = emergency.dispatches
      .map((d) => d.estimated_duration_min)
      .filter((v) => typeof v === 'number' && Number.isFinite(v))
    if (backendDurations.length > 0) {
      const avg = backendDurations.reduce((a, b) => a + b, 0) / backendDurations.length
      return `${avg.toFixed(1)} min (OSRM Est.)`
    }
    const simAvg =
      responseTimeAnalytics.reduce((acc, row) => acc + (Number(row.ambulance) || 0), 0) /
      Math.max(1, responseTimeAnalytics.length)
    return `~${simAvg.toFixed(1)} min (Simulated)`
  })()

  const dynamicStats = dashboardStats.map((stat) => {
    if (stat.id === 'incidents') {
      const extra = Math.max(0, incidents.length - 8)
      return { ...stat, value: stat.value + extra }
    }
    if (stat.id === 'repairs') {
      const repairingCount = incidents.filter((i) => i.status === 'repair_in_progress').length
      return { ...stat, value: 21 + repairingCount }
    }
    return stat
  })
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
    >
      {/* Page Header */}
      <div className="mb-8">
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-2xl sm:text-3xl font-bold"
          style={{ color: 'var(--text-primary)' }}
        >
          Dashboard <span style={{ color: 'var(--accent-orange)' }}>Overview</span>
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="text-sm mt-2"
          style={{ color: 'var(--text-secondary)' }}
        >
          Real-time road safety monitoring & analytics for smart-city infrastructure
        </motion.p>
      </div>

      {/* Stats Cards */}
      <motion.div
        variants={staggerContainer}
        initial="hidden"
        animate="visible"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 mb-6"
      >
        {dynamicStats.map((stat, i) => (
          <StatCard key={stat.id} {...stat} delay={i * 0.1} />
        ))}
      </motion.div>

      {/* RoadSOS Emergency Coordination Metrics */}
      <div className="glass-card p-5 mb-8">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <Siren size={16} className="text-red-500" />
              RoadSOS Accident-to-Care Operational Metrics
            </h2>
            <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              Distinguishes backend SQLite records from estimated/simulated baseline metrics.
            </p>
          </div>
          <span
            className="text-[10px] font-semibold px-2.5 py-1 rounded-full border"
            style={{
              background: emergency.backendStatus === 'connected' ? 'rgba(16, 185, 129, 0.12)' : 'rgba(251, 191, 36, 0.12)',
              color: emergency.backendStatus === 'connected' ? '#10B981' : '#D97706',
              borderColor: emergency.backendStatus === 'connected' ? 'rgba(16, 185, 129, 0.3)' : 'rgba(251, 191, 36, 0.3)',
            }}
          >
            {emergency.backendStatus === 'connected'
              ? `SQLite Connected (${emergency.incidents.length} backend incidents)`
              : 'Local Demo Fallback Active'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {[
            { label: 'Accident Reports', value: accidentReportsCount, tag: 'Logged + Seeded', icon: ShieldAlert, color: '#EF4444' },
            { label: 'High / Critical Priority', value: highPriorityCount, tag: 'Rule-Assessed', icon: Siren, color: '#FF7A1A' },
            { label: 'Active SOS Dispatches', value: activeDispatchCount, tag: 'Simulated', icon: Ambulance, color: '#3B82F6' },
            { label: 'Hospital Handovers', value: handoverCompletedCount, tag: 'Completed Workflow', icon: HeartPulse, color: '#10B981' },
            { label: 'Est. Response ETA', value: estimatedResponseAvg, tag: 'Estimated / No Live GPS', icon: Clock, color: '#8B5CF6' },
          ].map((metric) => (
            <div
              key={metric.label}
              className="p-3.5 rounded-xl border"
              style={{ background: 'var(--elevated-surface)', borderColor: 'var(--border-color)' }}
            >
              <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                <span>{metric.label}</span>
                <metric.icon size={14} style={{ color: metric.color }} />
              </div>
              <div className="text-lg font-extrabold mt-1" style={{ color: 'var(--text-primary)' }}>
                {metric.value}
              </div>
              <div className="text-[10px] mt-0.5 font-medium" style={{ color: metric.color }}>
                {metric.tag}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-5">
        <div className="lg:col-span-2">
          <IncidentAreaChart data={monthlyIncidents} />
        </div>
        <DistributionDonut
          data={areaDistribution}
          title="Area Distribution"
          subtitle="Pothole distribution by zone"
        />
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-5">
        <div className="lg:col-span-2">
          <SafetyLineChart data={safetyMetrics} />
        </div>
        <HighRiskZones zones={highRiskZones} />
      </div>

      {/* Bottom Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ActivityTimeline activities={activities} />
        <LiveAlertFeed alerts={alerts} />
      </div>
    </motion.div>
  )
}
