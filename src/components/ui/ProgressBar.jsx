import React from 'react'
import { motion } from 'framer-motion'
import { useTheme } from '../../context/ThemeContext'

export default function ProgressBar({ value, max = 100, color = '#3B82F6', height = 8, showLabel = false, animated = true }) {
  const { isDark } = useTheme()
  const percent = Math.min((value / max) * 100, 100)

  return (
    <div className="w-full">
      {showLabel && (
        <div className="flex justify-between mb-1.5">
          <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>{Math.round(percent)}%</span>
        </div>
      )}
      <div
        className="rounded-full overflow-hidden"
        style={{
          height: `${height}px`,
          background: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)',
        }}
      >
        <motion.div
          className="h-full rounded-full"
          style={{ background: color }}
          initial={animated ? { width: 0 } : { width: `${percent}%` }}
          animate={{ width: `${percent}%` }}
          transition={{ duration: 1.2, ease: [0.4, 0, 0.2, 1], delay: 0.3 }}
        />
      </div>
    </div>
  )
}
