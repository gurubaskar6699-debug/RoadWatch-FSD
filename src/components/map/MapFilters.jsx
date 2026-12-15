import React from 'react'
import { motion } from 'framer-motion'
import { useTheme } from '../../context/ThemeContext'
import { Filter, Layers, Radio } from 'lucide-react'

const filterOptions = [
  { id: 'all', label: 'All' },
  { id: 'critical', label: 'Critical' },
  { id: 'high', label: 'High' },
  { id: 'medium', label: 'Medium' },
  { id: 'low', label: 'Low' },
]

const typeOptions = [
  { id: 'all', label: 'All Types' },
  { id: 'pothole', label: 'Potholes' },
  { id: 'surface_damage', label: 'Surface Damage' },
  { id: 'waterlogging', label: 'Waterlogging' },
  { id: 'traffic_hazard', label: 'Traffic Hazard' },
  { id: 'road_accident', label: 'Road Accident' },
]

export default function MapFilters({ activeFilter, onFilterChange, activeType, onTypeChange }) {
  const { isDark } = useTheme()

  return (
    <motion.div
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.4, delay: 0.2 }}
      className="flex flex-col sm:flex-row gap-3"
    >
      {/* Severity Filter */}
      <div
        className="flex items-center gap-2 p-1.5 rounded-xl"
        style={{
          background: isDark ? 'rgba(15, 23, 42, 0.8)' : 'rgba(255,255,255,0.8)',
          backdropFilter: 'blur(12px)',
          border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.1)' : 'rgba(0,0,0,0.06)'}`,
        }}
      >
        <Filter className="w-3.5 h-3.5 ml-2" style={{ color: 'var(--text-secondary)' }} />
        {filterOptions.map(opt => (
          <button
            key={opt.id}
            onClick={() => onFilterChange(opt.id)}
            className="px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200"
            style={{
              background: activeFilter === opt.id
                ? isDark ? 'rgba(255, 122, 26, 0.15)' : 'rgba(255, 107, 0, 0.1)'
                : 'transparent',
              color: activeFilter === opt.id ? 'var(--accent-orange)' : 'var(--text-secondary)',
            }}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Type Filter */}
      <div
        className="flex items-center gap-2 p-1.5 rounded-xl overflow-x-auto"
        style={{
          background: isDark ? 'rgba(15, 23, 42, 0.8)' : 'rgba(255,255,255,0.8)',
          backdropFilter: 'blur(12px)',
          border: `1px solid ${isDark ? 'rgba(56, 189, 248, 0.1)' : 'rgba(0,0,0,0.06)'}`,
        }}
      >
        <Layers className="w-3.5 h-3.5 ml-2 flex-shrink-0" style={{ color: 'var(--text-secondary)' }} />
        {typeOptions.map(opt => (
          <button
            key={opt.id}
            onClick={() => onTypeChange(opt.id)}
            className="px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 whitespace-nowrap"
            style={{
              background: activeType === opt.id
                ? isDark ? 'rgba(59, 130, 246, 0.15)' : 'rgba(37, 99, 235, 0.1)'
                : 'transparent',
              color: activeType === opt.id ? 'var(--electric-blue)' : 'var(--text-secondary)',
            }}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </motion.div>
  )
}
