import React from 'react'
import { motion } from 'framer-motion'
import { useTheme } from '../../context/ThemeContext'
import GlassPanel from '../ui/GlassPanel'
import SectionHeader from '../ui/SectionHeader'
import ProgressBar from '../ui/ProgressBar'
import { AlertTriangle } from 'lucide-react'

export default function HighRiskZones({ zones }) {
  const { isDark } = useTheme()

  const getRiskColor = (risk) => {
    if (risk >= 90) return '#EF4444'
    if (risk >= 80) return '#FF7A1A'
    if (risk >= 70) return '#FBBF24'
    return '#10B981'
  }

  return (
    <GlassPanel>
      <SectionHeader title="High-Risk Zones" subtitle="Areas requiring immediate attention" />
      <div className="space-y-4">
        {zones.map((zone, i) => (
          <motion.div
            key={zone.zone}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.1, duration: 0.4 }}
            className="flex items-center gap-4 p-3 rounded-xl transition-all duration-200"
            style={{
              background: isDark ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.02)',
            }}
          >
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
              style={{
                background: `${getRiskColor(zone.risk)}15`,
                color: getRiskColor(zone.risk),
              }}
            >
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between mb-1">
                <span className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                  {zone.zone}
                </span>
                <span className="text-xs font-bold ml-2" style={{ color: getRiskColor(zone.risk) }}>
                  {zone.risk}%
                </span>
              </div>
              <div className="flex items-center gap-3 mb-2">
                <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {zone.type}
                </span>
                <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  •  {zone.incidents} incidents
                </span>
              </div>
              <ProgressBar value={zone.risk} color={getRiskColor(zone.risk)} height={5} />
            </div>
          </motion.div>
        ))}
      </div>
    </GlassPanel>
  )
}
