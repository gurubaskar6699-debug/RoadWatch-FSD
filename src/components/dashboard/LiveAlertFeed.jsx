import React from 'react'
import { motion } from 'framer-motion'
import { useTheme } from '../../context/ThemeContext'
import GlassPanel from '../ui/GlassPanel'
import SectionHeader from '../ui/SectionHeader'
import { AlertCircle, AlertTriangle, Info } from 'lucide-react'
import { getVisibleAlerts } from '../../context/roadWatchLogic'

export default function LiveAlertFeed({ alerts }) {
  const { isDark } = useTheme()
  const visibleAlerts = getVisibleAlerts(alerts)

  const alertConfig = {
    critical: { icon: AlertCircle, color: '#EF4444', bg: 'rgba(239, 68, 68, 0.08)', border: 'rgba(239, 68, 68, 0.2)' },
    warning: { icon: AlertTriangle, color: '#FBBF24', bg: 'rgba(251, 191, 36, 0.08)', border: 'rgba(251, 191, 36, 0.2)' },
    info: { icon: Info, color: '#3B82F6', bg: 'rgba(59, 130, 246, 0.08)', border: 'rgba(59, 130, 246, 0.2)' },
  }

  return (
    <GlassPanel>
      <SectionHeader
        title="Live Alerts"
        subtitle="Real-time monitoring feed"
        action={
          <div className="flex items-center gap-2">
            <div className="pulse-dot" style={{ background: '#EF4444' }} />
            <span className="text-xs font-medium" style={{ color: '#EF4444' }}>Live</span>
          </div>
        }
      />
      <div className="space-y-3">
        {visibleAlerts.map((alert, i) => {
          const config = alertConfig[alert.type] || alertConfig.info
          const Icon = config.icon

          return (
            <motion.div
              key={alert.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1, duration: 0.4 }}
              className="flex items-start gap-3 p-3.5 rounded-xl"
              style={{
                background: config.bg,
                border: `1px solid ${config.border}`,
              }}
            >
              <Icon className="w-4 h-4 flex-shrink-0 mt-0.5" style={{ color: config.color }} />
              <div className="flex-1 min-w-0">
                <p className="text-sm" style={{ color: 'var(--text-primary)' }}>
                  {alert.message}
                </p>
                <span className="text-xs mt-1 block" style={{ color: 'var(--text-secondary)' }}>
                  {alert.time}
                </span>
              </div>
            </motion.div>
          )
        })}
      </div>
    </GlassPanel>
  )
}
