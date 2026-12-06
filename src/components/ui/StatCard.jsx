import React from 'react'
import { motion } from 'framer-motion'
import { useTheme } from '../../context/ThemeContext'
import { useAnimatedCounter } from '../../hooks/useAnimations'
import { TrendingUp, TrendingDown } from 'lucide-react'
import * as LucideIcons from 'lucide-react'
import MiniSparkline from '../charts/MiniSparkline'

export default function StatCard({ title, value, suffix = '', change, changeLabel, icon, gradient, sparkline, status, delay = 0 }) {
  const { isDark } = useTheme()
  const Icon = LucideIcons[icon] || LucideIcons.Activity
  const { count, ref } = useAnimatedCounter(typeof value === 'number' && value > 10 ? value : 0, 1800, true)
  const displayValue = typeof value === 'number' && value > 10 ? count : value
  const isPositive = change > 0

  const statusColors = {
    success: '#10B981',
    warning: '#FBBF24',
    danger: '#EF4444',
    info: '#3B82F6',
  }

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay, ease: [0.4, 0, 0.2, 1] }}
      whileHover={{ y: -4, transition: { duration: 0.3 } }}
      className="glass-card p-5 relative overflow-hidden cursor-default"
      role="article"
      aria-label={`${title}: ${value}${suffix}`}
    >
      {/* Gradient accent top */}
      <div
        className={`absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r ${gradient}`}
      />

      {/* Background glow */}
      <div
        className="absolute -top-8 -right-8 w-24 h-24 rounded-full blur-2xl opacity-20"
        style={{
          background: statusColors[status] || statusColors.info,
        }}
      />

      <div className="flex items-start justify-between mb-3">
        <div
          className="w-11 h-11 rounded-xl flex items-center justify-center"
          style={{
            background: isDark
              ? `rgba(${status === 'success' ? '16,185,129' : status === 'warning' ? '251,191,36' : status === 'danger' ? '239,68,68' : '59,130,246'}, 0.12)`
              : `rgba(${status === 'success' ? '16,185,129' : status === 'warning' ? '251,191,36' : status === 'danger' ? '239,68,68' : '59,130,246'}, 0.08)`,
            color: statusColors[status] || statusColors.info,
          }}
        >
          <Icon className="w-5 h-5" />
        </div>

        {sparkline && <MiniSparkline data={sparkline} color={statusColors[status] || statusColors.info} />}
      </div>

      <div className="mb-1">
        <p className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
          {title}
        </p>
      </div>

      <div className="flex items-end justify-between">
        <div>
          <span className="counter-value text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
            {displayValue}{suffix}
          </span>
        </div>
        <div className="flex items-center gap-1">
          {isPositive ? (
            <TrendingUp className="w-3.5 h-3.5" style={{ color: '#10B981' }} />
          ) : (
            <TrendingDown className="w-3.5 h-3.5" style={{ color: '#EF4444' }} />
          )}
          <span className="text-xs font-medium" style={{ color: isPositive ? '#10B981' : '#EF4444' }}>
            {Math.abs(change)}{typeof change === 'number' && change % 1 !== 0 ? '' : ''}
          </span>
          <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            {changeLabel}
          </span>
        </div>
      </div>

      {/* Live pulse for active status */}
      {status === 'warning' && (
        <div className="absolute top-4 right-4">
          <div className="pulse-dot" style={{ background: statusColors.warning }} />
        </div>
      )}
    </motion.div>
  )
}
