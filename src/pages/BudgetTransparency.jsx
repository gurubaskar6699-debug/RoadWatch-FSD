import React from 'react'
import { motion } from 'framer-motion'
import { useTheme } from '../context/ThemeContext'
import BudgetMetrics from '../components/budget/BudgetMetrics'
import ContractorTable from '../components/budget/ContractorTable'
import BudgetBarChart from '../components/charts/BudgetBarChart'
import DistributionDonut from '../components/charts/DistributionDonut'
import GlassPanel from '../components/ui/GlassPanel'
import ProgressBar from '../components/ui/ProgressBar'
import SectionHeader from '../components/ui/SectionHeader'
import {
  budgetOverview,
  contractors,
  districtSpending,
  fundAllocation,
  monthlyBudgetTrend
} from '../data/mockData'
import { CheckCircle, Clock, AlertTriangle, TrendingUp } from 'lucide-react'

export default function BudgetTransparency() {
  const { isDark } = useTheme()

  const completionStats = [
    { label: 'Completed Projects', value: 42, total: 60, color: '#10B981', icon: CheckCircle },
    { label: 'In Progress', value: 14, total: 60, color: '#3B82F6', icon: Clock },
    { label: 'Delayed', value: 4, total: 60, color: '#EF4444', icon: AlertTriangle },
  ]

  const utilizationPercent = Math.round((budgetOverview.utilized / budgetOverview.totalAllocated) * 100)

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
    >
      {/* Header */}
      <div className="mb-8">
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-2xl sm:text-3xl font-bold"
          style={{ color: 'var(--text-primary)' }}
        >
          Budget <span style={{ color: 'var(--accent-orange)' }}>Transparency</span>
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="text-sm mt-2"
          style={{ color: 'var(--text-secondary)' }}
        >
          Financial transparency dashboard for road safety funding & contractor accountability
        </motion.p>
      </div>

      {/* Top Metrics */}
      <div className="mb-6">
        <BudgetMetrics data={budgetOverview} />
      </div>

      {/* Budget Utilization Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-5">
        <GlassPanel className="lg:col-span-1">
          <SectionHeader title="Budget Utilization" subtitle="Overall fund usage" />
          <div className="flex flex-col items-center">
            {/* Circular progress visualization */}
            <div className="relative w-40 h-40 mb-4">
              <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                <circle cx="50" cy="50" r="42" fill="none" stroke={isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)'} strokeWidth="8" />
                <motion.circle
                  cx="50" cy="50" r="42" fill="none" stroke="#10B981" strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={`${utilizationPercent * 2.64} 264`}
                  initial={{ strokeDasharray: '0 264' }}
                  animate={{ strokeDasharray: `${utilizationPercent * 2.64} 264` }}
                  transition={{ duration: 1.5, ease: [0.4, 0, 0.2, 1] }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>
                  {utilizationPercent}%
                </span>
                <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>Utilized</span>
              </div>
            </div>

            {/* Completion stats */}
            <div className="w-full space-y-3">
              {completionStats.map((stat, i) => (
                <motion.div
                  key={stat.label}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.5 + i * 0.1 }}
                  className="flex items-center gap-3"
                >
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{
                    background: `${stat.color}15`, color: stat.color
                  }}>
                    <stat.icon className="w-4 h-4" />
                  </div>
                  <div className="flex-1">
                    <div className="flex justify-between mb-1">
                      <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                        {stat.label}
                      </span>
                      <span className="text-xs font-bold" style={{ color: stat.color }}>
                        {stat.value}/{stat.total}
                      </span>
                    </div>
                    <ProgressBar value={stat.value} max={stat.total} color={stat.color} height={5} />
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </GlassPanel>

        <div className="lg:col-span-2">
          <BudgetBarChart
            data={monthlyBudgetTrend}
            title="Monthly Budget Trend"
            subtitle="Sanctioned vs Spent (₹ Crores)"
          />
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-5">
        <div className="lg:col-span-2">
          <BudgetBarChart
            data={districtSpending}
            title="District-wise Spending"
            subtitle="Allocated vs Spent by district (₹ Crores)"
          />
        </div>
        <DistributionDonut
          data={fundAllocation}
          title="Fund Allocation"
          subtitle="Budget distribution by category"
        />
      </div>

      {/* Transparency Insights */}
      <div className="mb-5">
        <GlassPanel>
          <SectionHeader title="Transparency Insights" subtitle="Key financial accountability metrics" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'On-Time Delivery Rate', value: '87%', trend: '+5%', color: '#10B981' },
              { label: 'Cost Overrun Cases', value: '3', trend: '-2', color: '#EF4444' },
              { label: 'Audit Pass Rate', value: '96%', trend: '+1%', color: '#3B82F6' },
              { label: 'Public Satisfaction', value: '4.2/5', trend: '+0.3', color: '#FF7A1A' },
            ].map((item, i) => (
              <motion.div
                key={item.label}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1 }}
                className="p-4 rounded-xl text-center"
                style={{
                  background: isDark ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.02)',
                  border: `1px solid ${isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)'}`,
                }}
              >
                <p className="text-2xl font-bold mb-1" style={{ color: item.color }}>{item.value}</p>
                <p className="text-xs mb-2" style={{ color: 'var(--text-secondary)' }}>{item.label}</p>
                <div className="flex items-center justify-center gap-1">
                  <TrendingUp className="w-3 h-3" style={{ color: '#10B981' }} />
                  <span className="text-xs font-medium" style={{ color: '#10B981' }}>{item.trend}</span>
                </div>
              </motion.div>
            ))}
          </div>
        </GlassPanel>
      </div>

      {/* Contractor Table */}
      <ContractorTable contractors={contractors} />
    </motion.div>
  )
}
