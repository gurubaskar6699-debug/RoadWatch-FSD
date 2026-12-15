import React from 'react'
import { motion } from 'framer-motion'
import { useTheme } from '../../context/ThemeContext'
import GlassPanel from '../ui/GlassPanel'
import SectionHeader from '../ui/SectionHeader'
import * as LucideIcons from 'lucide-react'
import { getVisibleActivities } from '../../context/roadWatchLogic'

export default function ActivityTimeline({ activities }) {
  const { isDark } = useTheme()
  const visibleActivities = getVisibleActivities(activities)

  const severityColors = {
    high: '#EF4444',
    warning: '#FBBF24',
    info: '#3B82F6',
    success: '#10B981',
  }

  return (
    <GlassPanel>
      <SectionHeader title="Activity Timeline" subtitle="Smart-city activity feed" />
      <div className="space-y-1 max-h-[420px] overflow-y-auto pr-1">
        {visibleActivities.map((activity, i) => {
          const Icon = LucideIcons[activity.icon] || LucideIcons.Activity
          const color = severityColors[activity.severity] || severityColors.info

          return (
            <motion.div
              key={activity.id}
              initial={{ opacity: 0, x: -15 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.07, duration: 0.35 }}
              className="flex items-start gap-3 p-3 rounded-xl transition-all duration-200 group"
              style={{
                borderLeft: `3px solid ${color}`,
              }}
            >
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5"
                style={{
                  background: `${color}15`,
                  color,
                }}
              >
                <Icon className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                  {activity.event}
                </p>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                  {activity.location}
                </p>
              </div>
              <span className="text-[11px] whitespace-nowrap flex-shrink-0" style={{ color: 'var(--text-secondary)' }}>
                {activity.time}
              </span>
            </motion.div>
          )
        })}
      </div>
    </GlassPanel>
  )
}
