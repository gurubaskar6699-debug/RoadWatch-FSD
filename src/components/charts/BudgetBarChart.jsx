import React from 'react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts'
import { useTheme } from '../../context/ThemeContext'
import GlassPanel from '../ui/GlassPanel'
import SectionHeader from '../ui/SectionHeader'

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload) return null
  return (
    <div style={{
      background: 'var(--bg-card)',
      border: '1px solid var(--border-color)',
      borderRadius: '12px',
      padding: '12px 16px',
      boxShadow: 'var(--shadow-lg)',
    }}>
      <p className="text-xs font-semibold mb-1" style={{ color: 'var(--text-primary)' }}>{label}</p>
      {payload.map((entry, i) => (
        <p key={i} className="text-xs" style={{ color: entry.color }}>
          {entry.name}: <span className="font-semibold">₹{entry.value}Cr</span>
        </p>
      ))}
    </div>
  )
}

export default function BudgetBarChart({ data, title = "Budget Comparison", subtitle = "" }) {
  const { isDark } = useTheme()
  const gridColor = isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)'
  const textColor = isDark ? '#CBD5E1' : '#6B7280'

  return (
    <GlassPanel>
      <SectionHeader title={title} subtitle={subtitle} />
      <div style={{ width: '100%', height: 300 }}>
        <ResponsiveContainer>
          <BarChart data={data} margin={{ top: 5, right: 20, left: 0, bottom: 5 }} barGap={4}>
            <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
            <XAxis dataKey={data[0]?.month ? 'month' : 'district'} stroke={textColor} tick={{ fontSize: 12 }} />
            <YAxis stroke={textColor} tick={{ fontSize: 12 }} />
            <Tooltip content={<CustomTooltip />} />
            <Legend wrapperStyle={{ fontSize: '12px', color: textColor }} />
            <Bar
              dataKey={data[0]?.sanctioned !== undefined ? 'sanctioned' : 'allocated'}
              name={data[0]?.sanctioned !== undefined ? 'Sanctioned' : 'Allocated'}
              fill="#3B82F6"
              radius={[6, 6, 0, 0]}
              maxBarSize={40}
            />
            <Bar
              dataKey="spent"
              name="Spent"
              fill="#10B981"
              radius={[6, 6, 0, 0]}
              maxBarSize={40}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </GlassPanel>
  )
}
