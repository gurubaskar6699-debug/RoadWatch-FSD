import React from 'react'
import { motion } from 'framer-motion'
import { useTheme } from '../../context/ThemeContext'
import { useAnimatedCounter } from '../../hooks/useAnimations'
import { IndianRupee, TrendingUp, Users, Eye, PiggyBank } from 'lucide-react'

const metricConfigs = [
  {
    id: 'allocated',
    title: 'Total Budget Allocated',
    icon: IndianRupee,
    color: '#3B82F6',
    gradient: 'from-blue-500 to-cyan-500',
    format: (v) => `₹${(v / 10000000).toFixed(1)}Cr`
  },
  {
    id: 'utilized',
    title: 'Budget Utilized',
    icon: TrendingUp,
    color: '#10B981',
    gradient: 'from-emerald-500 to-green-500',
    format: (v) => `₹${(v / 10000000).toFixed(1)}Cr`
  },
  {
    id: 'remaining',
    title: 'Remaining Funds',
    icon: PiggyBank,
    color: '#FF7A1A',
    gradient: 'from-orange-500 to-amber-500',
    format: (v) => `₹${(v / 10000000).toFixed(1)}Cr`
  },
  {
    id: 'transparency',
    title: 'Transparency Score',
    icon: Eye,
    color: '#8B5CF6',
    gradient: 'from-violet-500 to-purple-500',
    format: (v) => `${v}%`,
    rawValue: true
  },
  {
    id: 'contractors',
    title: 'Active Contractors',
    icon: Users,
    color: '#FBBF24',
    gradient: 'from-amber-500 to-yellow-500',
    format: (v) => `${v}`,
    rawValue: true
  },
]

export default function BudgetMetrics({ data }) {
  const { isDark } = useTheme()

  const values = {
    allocated: data.totalAllocated,
    utilized: data.utilized,
    remaining: data.remaining,
    transparency: data.transparencyScore,
    contractors: data.activeContractors,
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      {metricConfigs.map((metric, i) => (
        <BudgetMetricCard
          key={metric.id}
          metric={metric}
          value={values[metric.id]}
          delay={i * 0.1}
          isDark={isDark}
        />
      ))}
    </div>
  )
}

function BudgetMetricCard({ metric, value, delay, isDark }) {
  const { count, ref } = useAnimatedCounter(
    metric.rawValue ? value : Math.round(value / 10000000 * 10) / 10,
    1500,
    true
  )
  const Icon = metric.icon

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 25 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay, ease: [0.4, 0, 0.2, 1] }}
      whileHover={{ y: -3, transition: { duration: 0.25 } }}
      className="glass-card p-5 relative overflow-hidden"
    >
      <div className={`absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r ${metric.gradient}`} />
      <div
        className="absolute -top-6 -right-6 w-20 h-20 rounded-full blur-2xl opacity-15"
        style={{ background: metric.color }}
      />
      <div
        className="w-10 h-10 rounded-xl flex items-center justify-center mb-3"
        style={{
          background: `${metric.color}15`,
          color: metric.color,
        }}
      >
        <Icon className="w-5 h-5" />
      </div>
      <p className="text-xs font-medium uppercase tracking-wider mb-1" style={{ color: 'var(--text-secondary)' }}>
        {metric.title}
      </p>
      <p className="counter-value text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
        {metric.format(value)}
      </p>
    </motion.div>
  )
}
