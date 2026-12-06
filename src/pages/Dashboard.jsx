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

export default function Dashboard() {
  const { activities, alerts, incidents, reports } = useRoadWatch()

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
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 mb-8"
      >
        {dynamicStats.map((stat, i) => (
          <StatCard key={stat.id} {...stat} delay={i * 0.1} />
        ))}
      </motion.div>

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
