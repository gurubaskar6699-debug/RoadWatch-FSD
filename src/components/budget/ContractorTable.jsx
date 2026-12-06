import React, { useState, useMemo } from 'react'
import { motion } from 'framer-motion'
import { useTheme } from '../../context/ThemeContext'
import GlassPanel from '../ui/GlassPanel'
import StatusBadge from '../ui/StatusBadge'
import ProgressBar from '../ui/ProgressBar'
import { Search, Download } from 'lucide-react'

export default function ContractorTable({ contractors }) {
  const { isDark } = useTheme()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  const filtered = useMemo(() => {
    return contractors.filter((c) => {
      const matchesSearch =
        c.name.toLowerCase().includes(search.toLowerCase()) ||
        c.area.toLowerCase().includes(search.toLowerCase())
      const matchesStatus = statusFilter === 'all' || c.status === statusFilter
      return matchesSearch && matchesStatus
    })
  }, [contractors, search, statusFilter])

  const formatCurrency = (val) => {
    if (val >= 10000000) return `₹${(val / 10000000).toFixed(1)}Cr`
    if (val >= 100000) return `₹${(val / 100000).toFixed(1)}L`
    return `₹${val.toLocaleString()}`
  }

  const getScoreColor = (score) => {
    if (score >= 4.5) return '#10B981'
    if (score >= 4.0) return '#3B82F6'
    if (score >= 3.5) return '#FBBF24'
    return '#EF4444'
  }

  const getCompletionColor = (rate) => {
    if (rate >= 90) return '#10B981'
    if (rate >= 70) return '#3B82F6'
    if (rate >= 50) return '#FBBF24'
    return '#EF4444'
  }

  const handleExportCsv = () => {
    const header = ['Contractor', 'Area Assigned', 'Allocated (INR)', 'Used (INR)', 'Completion %', 'Accountability', 'Status']
    const rows = filtered.map((c) => [
      `"${c.name}"`,
      `"${c.area}"`,
      c.allocated,
      c.used,
      c.completion,
      c.accountability,
      c.status,
    ])
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `roadwatch-contractors-${new Date().toISOString().split('T')[0]}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <GlassPanel padding="p-0" className="overflow-hidden">
      <div className="p-5 pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
            Contractor Performance
          </h3>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            Detailed contractor accountability & fund utilization
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search contractor..."
              className="bg-[var(--bg-main)] pl-8 pr-3 py-1.5 rounded-xl border border-[var(--border-color)] text-xs text-primary focus:outline-none focus:border-blue-500 w-44"
            />
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-secondary" />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-[var(--bg-main)] px-3 py-1.5 rounded-xl border border-[var(--border-color)] text-xs text-primary focus:outline-none"
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="completed">Completed</option>
            <option value="delayed">Delayed</option>
          </select>

          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-color)] text-xs font-semibold text-primary hover:border-blue-500 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
        </div>
      </div>

      <div className="overflow-x-auto mt-4">
        <table className="premium-table">
          <thead>
            <tr>
              <th>Contractor</th>
              <th>Area Assigned</th>
              <th>Funds Allocated</th>
              <th>Funds Used</th>
              <th>Completion</th>
              <th>Accountability</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-center py-8 text-secondary text-xs">
                  No contractors match the current filter.
                </td>
              </tr>
            ) : (
              filtered.map((c, i) => (
                <motion.tr
                  key={c.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05, duration: 0.35 }}
                >
                  <td>
                    <div className="flex items-center gap-3">
                      <div
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold text-white"
                        style={{
                          background: `linear-gradient(135deg, ${getScoreColor(c.accountability)}, ${getScoreColor(c.accountability)}cc)`,
                        }}
                      >
                        {c.name.charAt(0)}
                      </div>
                      <span className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>
                        {c.name}
                      </span>
                    </div>
                  </td>
                  <td>
                    <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>{c.area}</span>
                  </td>
                  <td>
                    <span className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                      {formatCurrency(c.allocated)}
                    </span>
                  </td>
                  <td>
                    <span className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                      {formatCurrency(c.used)}
                    </span>
                  </td>
                  <td>
                    <div className="flex items-center gap-2 min-w-[120px]">
                      <ProgressBar
                        value={c.completion}
                        color={getCompletionColor(c.completion)}
                        height={6}
                        animated={true}
                      />
                      <span className="text-xs font-bold whitespace-nowrap" style={{ color: getCompletionColor(c.completion) }}>
                        {c.completion}%
                      </span>
                    </div>
                  </td>
                  <td>
                    <div className="flex items-center gap-2">
                      <div className="flex gap-0.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <div
                            key={star}
                            className="w-3 h-3 rounded-sm"
                            style={{
                              background: star <= Math.floor(c.accountability)
                                ? getScoreColor(c.accountability)
                                : isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)',
                            }}
                          />
                        ))}
                      </div>
                      <span className="text-xs font-semibold" style={{ color: getScoreColor(c.accountability) }}>
                        {c.accountability}
                      </span>
                    </div>
                  </td>
                  <td>
                    <StatusBadge status={c.status} />
                  </td>
                </motion.tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </GlassPanel>
  )
}
