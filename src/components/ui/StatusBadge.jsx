import React from 'react'
import { useTheme } from '../../context/ThemeContext'

export default function StatusBadge({ status, size = 'sm' }) {
  const { isDark } = useTheme()

  const config = {
    active: { label: 'Active', bg: 'rgba(59, 130, 246, 0.12)', color: '#3B82F6', dot: '#3B82F6' },
    escalated: { label: 'SOS Escalated', bg: 'rgba(239, 68, 68, 0.15)', color: '#EF4444', dot: '#EF4444' },
    dispatched: { label: 'Dispatched', bg: 'rgba(255, 122, 26, 0.14)', color: '#FF7A1A', dot: '#FF7A1A' },
    resolved: { label: 'Resolved', bg: 'rgba(16, 185, 129, 0.12)', color: '#10B981', dot: '#10B981' },
    completed: { label: 'Completed', bg: 'rgba(16, 185, 129, 0.12)', color: '#10B981', dot: '#10B981' },
    delayed: { label: 'Delayed', bg: 'rgba(239, 68, 68, 0.12)', color: '#EF4444', dot: '#EF4444' },
    scheduled: { label: 'Scheduled', bg: 'rgba(251, 191, 36, 0.12)', color: '#FBBF24', dot: '#FBBF24' },
    repair_in_progress: { label: 'Repairing', bg: 'rgba(255, 122, 26, 0.12)', color: '#FF7A1A', dot: '#FF7A1A' },
    monitoring: { label: 'Monitoring', bg: 'rgba(139, 92, 246, 0.12)', color: '#8B5CF6', dot: '#8B5CF6' },
    critical: { label: 'Critical', bg: 'rgba(239, 68, 68, 0.15)', color: '#EF4444', dot: '#EF4444' },
    high: { label: 'High', bg: 'rgba(255, 122, 26, 0.12)', color: '#FF7A1A', dot: '#FF7A1A' },
    medium: { label: 'Medium', bg: 'rgba(251, 191, 36, 0.12)', color: '#FBBF24', dot: '#FBBF24' },
    low: { label: 'Low', bg: 'rgba(16, 185, 129, 0.12)', color: '#10B981', dot: '#10B981' },
    warning: { label: 'Warning', bg: 'rgba(251, 191, 36, 0.12)', color: '#FBBF24', dot: '#FBBF24' },
    info: { label: 'Info', bg: 'rgba(59, 130, 246, 0.12)', color: '#3B82F6', dot: '#3B82F6' },
    success: { label: 'Success', bg: 'rgba(16, 185, 129, 0.12)', color: '#10B981', dot: '#10B981' },
  }

  const cfg = config[status] || config.info
  const sizeClass = size === 'sm' ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'

  return (
    <span
      className={`status-badge ${sizeClass}`}
      style={{ background: cfg.bg, color: cfg.color }}
    >
      <span
        className="w-1.5 h-1.5 rounded-full inline-block"
        style={{ background: cfg.dot }}
      />
      {cfg.label}
    </span>
  )
}
