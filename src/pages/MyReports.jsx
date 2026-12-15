import React, { useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useTheme } from '../context/ThemeContext'
import { useRoadWatch } from '../context/RoadWatchContext'
import { useEmergencyData } from '../hooks/useEmergencyData'
import GlassPanel from '../components/ui/GlassPanel'
import StatCard from '../components/ui/StatCard'
import StatusBadge from '../components/ui/StatusBadge'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend, PieChart, Pie, Cell
} from 'recharts'
import {
  FileText, CheckCircle2, Zap, Search,
  Calendar, Wrench, Plus, Download, ArrowRight, X, Check
} from 'lucide-react'
import {
  contractorActivityLogs,
  monthlyReportTrends,
  reportAreaDistribution,
  contractors
} from '../data/mockData'

export default function MyReports() {
  const { isDark } = useTheme()
  const { reports, incidents, sosDispatches, addReport, advanceReportStage } = useRoadWatch()
  const emergency = useEmergencyData()
  const [submittingReport, setSubmittingReport] = useState(false)
  const [reportNotice, setReportNotice] = useState(null)
  const [modalError, setModalError] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [selectedReportId, setSelectedReportId] = useState(reports[0]?.id || '')
  const [showNewModal, setShowNewModal] = useState(false)
  const [newForm, setNewForm] = useState({
    area: '',
    issueType: 'Pothole Cluster',
    severity: 'high',
    contractor: contractors[0].name,
    description: '',
  })

  const reportsStats = useMemo(() => {
    const extraTotal = Math.max(0, reports.length - 5)
    const resolvedCount = reports.filter((r) => r.status === 'completed').length
    const pendingCount = reports.filter((r) => r.status === 'active' || r.status === 'repair_in_progress' || r.status === 'dispatched').length
    const delayedCount = reports.filter((r) => r.status === 'delayed' || r.status === 'escalated').length
    return [
      { id: 'submitted', title: 'Total Submitted', value: 124 + extraTotal, change: 18, changeLabel: 'vs last month', icon: 'FileText', gradient: 'from-blue-500 to-indigo-500', status: 'info' },
      { id: 'resolved', title: 'Resolved Reports', value: 88 + resolvedCount, change: 24, changeLabel: 'vs last month', icon: 'CheckCircle2', gradient: 'from-emerald-500 to-green-500', status: 'success' },
      { id: 'pending', title: 'Pending Actions', value: 28 + pendingCount, change: -4, changeLabel: 'vs last week', icon: 'Clock', gradient: 'from-amber-500 to-orange-500', status: 'warning' },
      { id: 'avgTime', title: 'Avg Resolution Time', value: 4.2, suffix: ' Days', change: -0.8, changeLabel: 'improvement', icon: 'Zap', gradient: 'from-purple-500 to-pink-500', status: 'success' },
      { id: 'escalated', title: 'Escalated Cases', value: 3 + delayedCount, change: 1, changeLabel: 'new this week', icon: 'AlertTriangle', gradient: 'from-red-500 to-orange-500', status: 'danger' },
    ]
  }, [reports])

  const selectedReport = reports.find((r) => r.id === selectedReportId) || reports[0]
  const linkedIncident = selectedReport
    ? incidents.find(
        (i) =>
          String(i.id) === String(selectedReport.linkedIncidentId ?? selectedReport.incidentId ?? '') ||
          String(i.linkedReportId || '') === String(selectedReport.id)
      ) || null
    : null
  const linkedDispatch = selectedReport
    ? sosDispatches.find(
        (d) =>
          (selectedReport.sosDispatchId && d.id === selectedReport.sosDispatchId) ||
          (linkedIncident && String(d.incidentId) === String(linkedIncident.id))
      ) || null
    : null
  const linkedBackendDispatch = selectedReport
    ? emergency.dispatches.find(
        (d) =>
          (selectedReport.sosDispatchId && d.id === selectedReport.sosDispatchId) ||
          String(d.incident_id) === String(selectedReport.backendIncidentId || selectedReport.linkedIncidentId || '') ||
          (linkedIncident?.backendIncidentId && String(d.incident_id) === String(linkedIncident.backendIncidentId))
      ) || null
    : null
  const resolvedDispatchId =
    linkedBackendDispatch?.id || selectedReport?.sosDispatchId || linkedDispatch?.id || 'Not Dispatched'
  const resolvedDispatchEvents =
    linkedBackendDispatch?.events?.length > 0
      ? linkedBackendDispatch.events
      : selectedReport?.dispatchHistory?.length > 0
      ? selectedReport.dispatchHistory
      : linkedDispatch?.history || []
  const reportCoordinates = useMemo(() => {
    const lat = selectedReport?.lat ?? linkedIncident?.lat
    const lng = selectedReport?.lng ?? linkedIncident?.lng
    if (typeof lat === 'number' && typeof lng === 'number') {
      return `${lat.toFixed(4)}, ${lng.toFixed(4)}`
    }
    return 'Not attached'
  }, [selectedReport, linkedIncident])

  const filteredReports = reports.filter((report) => {
    const matchesSearch =
      report.area.toLowerCase().includes(searchTerm.toLowerCase()) ||
      report.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      report.issueType.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesStatus = statusFilter === 'all' || report.status === statusFilter
    return matchesSearch && matchesStatus
  })

  const handleExportCsv = () => {
    const header = ['Report ID', 'Area', 'Category', 'Severity/Priority', 'Coordinates', 'Linked Dispatch ID', 'Date Submitted', 'Contractor', 'Status', 'ETA']
    const rows = filteredReports.map((r) => {
      const inc = incidents.find(
        (i) =>
          String(i.id) === String(r.linkedIncidentId ?? r.incidentId ?? '') ||
          String(i.linkedReportId || '') === String(r.id)
      )
      const lat = r.lat ?? inc?.lat
      const lng = r.lng ?? inc?.lng
      const coords = typeof lat === 'number' && typeof lng === 'number' ? `${lat.toFixed(4)}, ${lng.toFixed(4)}` : 'N/A'
      return [
        r.id,
        `"${r.area.replace(/"/g, '""')}"`,
        r.issueType,
        r.severity,
        `"${coords}"`,
        r.sosDispatchId || 'None',
        r.dateSubmitted,
        `"${(r.contractor || 'Awaiting').replace(/"/g, '""')}"`,
        r.status,
        r.estimatedResolution || '',
      ]
    })
    const csv = [header.join(','), ...rows.map((row) => row.join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `roadwatch-reports-${new Date().toISOString().split('T')[0]}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const handleCreateReport = async (e) => {
    e.preventDefault()
    if (submittingReport) return
    setModalError('')

    const areaTrimmed = newForm.area.trim()
    const descTrimmed = newForm.description.trim()
    if (areaTrimmed.length < 2 || descTrimmed.length < 5) {
      setModalError('Location (min 2 chars) and description (min 5 chars) are required.')
      return
    }

    const severityToInjury = {
      critical: 'severe',
      high: 'moderate',
      medium: 'minor',
      low: 'none',
    }
    const issueToType = {
      'Road Accident': 'collision',
      'Pothole Cluster': 'road_debris',
      'Surface Damage': 'road_debris',
      Waterlogging: 'road_debris',
      'Traffic Hazard': 'other',
    }

    setSubmittingReport(true)
    try {
      if (emergency.backendStatus === 'connected') {
        const res = await emergency.submitBackendIncident({
          incident_type: issueToType[newForm.issueType] || 'collision',
          latitude: 12.9716,
          longitude: 77.5946,
          location_label: areaTrimmed,
          description: descTrimmed,
          reported_injury_severity: severityToInjury[newForm.severity] || 'unknown',
          people_involved: 1,
          road_blockage: 'partial_lane',
          immediate_hazards: [],
          is_simulated: false,
          auto_assess_priority: true,
        })

        if (!res.ok && !res.isNetworkError) {
          setModalError(res.error || 'Backend validation rejected report.')
          return
        }

        if (res.ok && res.incident) {
          const created = addReport({
            area: areaTrimmed,
            issueType: newForm.issueType,
            severity: newForm.severity,
            contractor: newForm.contractor,
            description: descTrimmed,
            reporter: 'Citizen Portal',
            lat: res.incident.latitude,
            lng: res.incident.longitude,
            incidentId: res.incident.id,
            backendIncidentId: res.incident.id,
            backendPriority: res.incident.priority,
          })
          setSelectedReportId(created.id)
          setReportNotice({
            type: 'info',
            text: `Report ${created.id} persisted to backend SQLite as ${res.incident.id} (Priority: ${res.incident.priority}).`,
          })
          setNewForm({
            area: '',
            issueType: 'Pothole Cluster',
            severity: 'high',
            contractor: contractors[0].name,
            description: '',
          })
          setShowNewModal(false)
          return
        }
      }

      const created = addReport({
        area: areaTrimmed,
        issueType: newForm.issueType,
        severity: newForm.severity,
        contractor: newForm.contractor,
        description: descTrimmed,
        reporter: 'Citizen Portal',
      })
      setSelectedReportId(created.id)
      setReportNotice({
        type: 'warning',
        text: `Backend offline — report ${created.id} saved in LocalStorage demonstration fallback only.`,
      })
      setNewForm({
        area: '',
        issueType: 'Pothole Cluster',
        severity: 'high',
        contractor: contractors[0].name,
        description: '',
      })
      setShowNewModal(false)
    } finally {
      setSubmittingReport(false)
    }
  }

  const hasPendingStages = selectedReport?.timeline?.some((t) => !t.completed)

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.5 }}
    >
      {/* Header */}
      <div className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>
            My Reports & <span style={{ color: 'var(--accent-orange)' }}>Complaints</span>
          </h1>
          <p className="text-sm mt-2" style={{ color: 'var(--text-secondary)' }}>
            Track citizen submissions, view interactive repair stages, and audit contractor performance.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold border border-[var(--border-color)] bg-[var(--bg-card)] text-primary hover:border-blue-500 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            onClick={() => setShowNewModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white shadow-md transition-transform hover:scale-[1.02] cursor-pointer"
            style={{ background: 'linear-gradient(135deg, #FF6B00, #FF7A1A)' }}
          >
            <Plus className="w-4 h-4" />
            Submit New Report
          </button>
        </div>
      </div>

      {/* Report Feedback Banner */}
      {reportNotice && (
        <div
          className="mb-5 px-4 py-3 rounded-xl border text-xs flex items-center justify-between gap-3"
          style={{
            background: reportNotice.type === 'warning' ? 'rgba(251, 191, 36, 0.1)' : 'rgba(16, 185, 129, 0.1)',
            borderColor: reportNotice.type === 'warning' ? 'rgba(251, 191, 36, 0.35)' : 'rgba(16, 185, 129, 0.35)',
            color: reportNotice.type === 'warning' ? '#D97706' : '#10B981',
          }}
        >
          <span>{reportNotice.text}</span>
          <button type="button" onClick={() => setReportNotice(null)} className="cursor-pointer" aria-label="Dismiss report notice">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Top row stats counters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 mb-8">
        {reportsStats.map((stat, i) => (
          <StatCard key={stat.id} {...stat} delay={i * 0.05} />
        ))}
      </div>

      {/* Main Split Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-8">
        {/* Left 2 Columns: Table of Reports */}
        <div className="lg:col-span-2 flex flex-col gap-4">
          <GlassPanel className="flex flex-col h-full" padding="p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <h2 className="text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
                Citizen Complaint Ledger
              </h2>

              {/* Search & Filter deck */}
              <div className="flex gap-2 items-center flex-wrap">
                <div className="relative">
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search area/ID..."
                    className="bg-[var(--bg-main)] pl-8 pr-3 py-1.5 rounded-xl border border-[var(--border-color)] text-xs focus:outline-none focus:border-blue-500 text-primary w-40 sm:w-48"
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
                  <option value="escalated">SOS Escalated</option>
                  <option value="dispatched">Dispatched</option>
                  <option value="repair_in_progress">Repairing</option>
                  <option value="completed">Completed</option>
                  <option value="delayed">Delayed</option>
                </select>
              </div>
            </div>

            {/* Reports list table wrapper */}
            <div className="overflow-x-auto">
              <table className="premium-table">
                <thead>
                  <tr>
                    <th>Report ID</th>
                    <th>Area / Location</th>
                    <th>Type</th>
                    <th>Severity</th>
                    <th>Submitted</th>
                    <th>Contractor</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredReports.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-8 text-secondary">
                        No reports matching filters.
                      </td>
                    </tr>
                  ) : (
                    filteredReports.map((report) => (
                      <tr
                        key={report.id}
                        onClick={() => setSelectedReportId(report.id)}
                        className={`cursor-pointer transition-colors ${
                          selectedReport?.id === report.id
                            ? isDark ? 'bg-[rgba(56,189,248,0.06)]' : 'bg-[rgba(37,99,235,0.04)]'
                            : ''
                        }`}
                      >
                        <td className="font-bold text-xs whitespace-nowrap" style={{ color: 'var(--text-primary)' }}>
                          {report.id}
                        </td>
                        <td>
                          <div className="flex flex-col">
                            <span className="font-medium text-xs truncate max-w-[150px] sm:max-w-[200px]" style={{ color: 'var(--text-primary)' }}>
                              {report.area}
                            </span>
                          </div>
                        </td>
                        <td className="text-xs whitespace-nowrap" style={{ color: 'var(--text-secondary)' }}>
                          {report.issueType}
                        </td>
                        <td>
                          <StatusBadge status={report.severity} />
                        </td>
                        <td className="text-xs whitespace-nowrap" style={{ color: 'var(--text-secondary)' }}>
                          {report.dateSubmitted}
                        </td>
                        <td className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                          {report.contractor || 'Awaiting dispatch'}
                        </td>
                        <td>
                          <StatusBadge status={report.status} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </GlassPanel>
        </div>

        {/* Right 1 Column: Interactive Timeline Details */}
        <div className="lg:col-span-1">
          <GlassPanel className="h-full flex flex-col gap-4" padding="p-5">
            {selectedReport ? (
              <>
                <div className="border-b border-[var(--border-color)] pb-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-blue-500">Active Audit Focus</span>
                    <span className="text-[10px] font-mono text-secondary">{selectedReport.id}</span>
                  </div>
                  <h3 className="text-sm font-bold mt-1.5 truncate" style={{ color: 'var(--text-primary)' }}>{selectedReport.area}</h3>
                  <p className="text-xs mt-1 text-secondary leading-normal">{selectedReport.description}</p>
                  {selectedReport.sosDispatchId && (
                    <div className="mt-2 px-2.5 py-1.5 rounded-lg bg-red-500/10 border border-red-500/25 text-[11px] font-semibold text-red-500">
                      Linked SOS {selectedReport.sosDispatchId} • {selectedReport.sosStage || 'Active'}
                    </div>
                  )}
                </div>

                {/* Meta details */}
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="bg-[var(--elevated-surface)] p-2.5 rounded-xl border border-[var(--border-color)]">
                    <span className="text-[9px] block text-secondary font-semibold uppercase">Category & Priority</span>
                    <span className="font-bold text-xs mt-0.5 block truncate capitalize" style={{ color: 'var(--text-primary)' }}>
                      {selectedReport.issueType} ({selectedReport.severity})
                    </span>
                  </div>
                  <div className="bg-[var(--elevated-surface)] p-2.5 rounded-xl border border-[var(--border-color)]">
                    <span className="text-[9px] block text-secondary font-semibold uppercase">Coordinates</span>
                    <span className="font-bold font-mono text-xs mt-0.5 block truncate" style={{ color: 'var(--text-primary)' }}>
                      {reportCoordinates}
                    </span>
                  </div>
                  <div className="bg-[var(--elevated-surface)] p-2.5 rounded-xl border border-[var(--border-color)]">
                    <span className="text-[9px] block text-secondary font-semibold uppercase">Linked Dispatch ID</span>
                    <span className="font-bold font-mono text-xs mt-0.5 block truncate" style={{ color: 'var(--text-primary)' }}>
                      {resolvedDispatchId}
                    </span>
                  </div>
                  <div className="bg-[var(--elevated-surface)] p-2.5 rounded-xl border border-[var(--border-color)]">
                    <span className="text-[9px] block text-secondary font-semibold uppercase">Contractor / ETA</span>
                    <span className="font-bold text-xs mt-0.5 block truncate" style={{ color: 'var(--text-primary)' }}>
                      {selectedReport.contractor || 'Awaiting'} • {selectedReport.estimatedResolution || 'Pending'}
                    </span>
                  </div>
                </div>

                {resolvedDispatchEvents.length > 0 && (
                  <div className="bg-[var(--elevated-surface)] p-3 rounded-xl border border-[var(--border-color)] space-y-1.5 max-h-40 overflow-y-auto">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-blue-500 block">
                      Dispatch History ({linkedBackendDispatch ? 'Backend SQLite' : 'Local / Synced'})
                    </span>
                    {resolvedDispatchEvents.map((entry, hIdx) => (
                      <div key={entry.id || hIdx} className="flex flex-col text-[11px] border-t border-[var(--border-color)] pt-1 first:border-t-0 first:pt-0">
                        <div className="flex items-center justify-between" style={{ color: 'var(--text-primary)' }}>
                          <span className="font-semibold">{entry.stage}</span>
                          <span className="text-[10px] text-secondary">
                            {entry.timestamp ? new Date(entry.timestamp).toLocaleTimeString() : 'Logged'}
                          </span>
                        </div>
                        {(entry.event_note || entry.note) && (
                          <span className="text-[10px] text-secondary">{entry.event_note || entry.note}</span>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Timeline Stepper */}
                <div className="flex-1 flex flex-col gap-3 mt-1 overflow-y-auto max-h-[300px]">
                  <span className="text-[11px] font-bold text-secondary uppercase tracking-widest">Workflow Auditing Stages</span>
                  {selectedReport.timeline.map((item, idx) => (
                    <div key={idx} className="flex gap-3">
                      <div className="flex flex-col items-center flex-shrink-0">
                        <div className={`w-5 h-5 rounded-full flex items-center justify-center border text-[9px] font-bold ${
                          item.completed
                            ? 'bg-[rgba(16,185,129,0.12)] border-[#10B981] text-[#10B981]'
                            : 'bg-[var(--bg-main)] border-[var(--border-color)] text-secondary'
                        }`}>
                          {item.completed ? <CheckCircle2 className="w-3.5 h-3.5" /> : idx + 1}
                        </div>
                        {idx < selectedReport.timeline.length - 1 && (
                          <div className={`w-0.5 h-10 ${item.completed ? 'bg-[#10B981]' : 'bg-[var(--border-color)]'}`} />
                        )}
                      </div>

                      <div className="flex flex-col">
                        <span className="text-xs font-bold" style={{ color: item.completed ? 'var(--text-primary)' : 'var(--text-secondary)' }}>
                          {item.stage}
                        </span>
                        <span className="text-[10px] text-secondary mt-0.5 leading-snug">{item.desc}</span>
                        {item.date !== 'Pending' && (
                          <span className="text-[8.5px] text-blue-500 font-semibold mt-0.5 flex items-center gap-1">
                            <Calendar className="w-2.5 h-2.5" /> {item.date}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {hasPendingStages && (
                  <button
                    onClick={() => advanceReportStage(selectedReport.id)}
                    className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                    style={{ background: 'linear-gradient(135deg, #2563EB, #3B82F6)' }}
                  >
                    Advance Next Audit Stage <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </>
            ) : (
              <div className="flex flex-col items-center justify-center text-center h-full py-16 text-secondary text-xs">
                Select a report to view live workflow auditing timeline.
              </div>
            )}
          </GlassPanel>
        </div>
      </div>

      {/* Analytics Charts & Live Feed Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-1">
          <GlassPanel className="flex flex-col gap-3 h-full" padding="p-5">
            <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <Zap className="w-4 h-4 text-blue-500" /> Resolution Velocity
            </h3>
            <div className="h-60 mt-4">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={monthlyReportTrends} margin={{ top: 5, right: 5, left: -25, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)'} />
                  <XAxis dataKey="month" stroke="var(--text-secondary)" fontSize={10} tickLine={false} />
                  <YAxis stroke="var(--text-secondary)" fontSize={10} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      background: 'var(--bg-card)',
                      borderColor: 'var(--border-color)',
                      borderRadius: '10px'
                    }}
                  />
                  <Legend verticalAlign="top" height={36} wrapperStyle={{ fontSize: 10 }} />
                  <Line type="monotone" name="Submitted" dataKey="submitted" stroke="var(--accent-orange)" strokeWidth={2.5} activeDot={{ r: 6 }} />
                  <Line type="monotone" name="Resolved" dataKey="resolved" stroke="#10B981" strokeWidth={2.5} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </GlassPanel>
        </div>

        <div className="lg:col-span-1">
          <GlassPanel className="flex flex-col gap-3 h-full" padding="p-5">
            <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <FileText className="w-4 h-4 text-purple-500" /> Defect Categorization
            </h3>
            <div className="h-60 mt-4 flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={reportAreaDistribution}
                    cx="50%"
                    cy="45%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {reportAreaDistribution.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      background: 'var(--bg-card)',
                      borderColor: 'var(--border-color)',
                      borderRadius: '10px',
                      fontSize: '11px'
                    }}
                  />
                  <Legend verticalAlign="bottom" height={36} wrapperStyle={{ fontSize: 9 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </GlassPanel>
        </div>

        <div className="lg:col-span-1">
          <GlassPanel className="flex flex-col gap-3 h-full" padding="p-5">
            <h3 className="text-xs font-bold uppercase tracking-wider flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <Wrench className="w-4 h-4 text-orange-500" /> Live Field Operations
            </h3>
            <p className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
              Real-time audits of contractor dispatches and road paving clearances.
            </p>
            <div className="flex-1 flex flex-col gap-3.5 mt-2">
              {contractorActivityLogs.map((log) => (
                <div key={log.id} className="flex items-start gap-2.5">
                  <div className={`w-1.5 h-1.5 rounded-full mt-2 flex-shrink-0 ${
                    log.severity === 'success' ? 'bg-[#10B981]' : log.severity === 'warning' ? 'bg-[#EF4444]' : 'bg-blue-500'
                  }`} />
                  <div className="flex flex-col gap-0.5 text-xs">
                    <span className="font-bold truncate" style={{ color: 'var(--text-primary)' }}>{log.contractor}</span>
                    <span className="text-[10.5px] leading-tight" style={{ color: 'var(--text-secondary)' }}>
                      {log.action} at <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>{log.area}</span>
                    </span>
                    <span className="text-[9px] mt-0.5 text-blue-500 font-semibold">{log.time}</span>
                  </div>
                </div>
              ))}
            </div>
          </GlassPanel>
        </div>
      </div>

      {/* Submit New Report Modal */}
      <AnimatePresence>
        {showNewModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.6 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowNewModal(false)}
              className="absolute inset-0 bg-[#07111f]"
            />
            <motion.form
              onSubmit={handleCreateReport}
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="glass-card relative max-w-md w-full p-6 z-10 flex flex-col gap-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-primary">Submit Citizen Road Report</h3>
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="text-secondary hover:text-primary"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-secondary">Road / Location</label>
                <input
                  type="text"
                  required
                  value={newForm.area}
                  onChange={(e) => setNewForm({ ...newForm, area: e.target.value })}
                  placeholder="e.g., Indiranagar 100ft Rd, Near Metro Station"
                  className="bg-[var(--bg-main)] px-3 py-2 rounded-xl border border-[var(--border-color)] text-xs text-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-secondary">Issue Type</label>
                  <select
                    value={newForm.issueType}
                    onChange={(e) => setNewForm({ ...newForm, issueType: e.target.value })}
                    className="bg-[var(--bg-main)] px-3 py-2 rounded-xl border border-[var(--border-color)] text-xs text-primary"
                  >
                    <option value="Road Accident">Road Accident</option>
                    <option value="Pothole Cluster">Pothole Cluster</option>
                    <option value="Surface Damage">Surface Damage</option>
                    <option value="Waterlogging">Waterlogging</option>
                    <option value="Traffic Hazard">Traffic Hazard</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-secondary">Severity</label>
                  <select
                    value={newForm.severity}
                    onChange={(e) => setNewForm({ ...newForm, severity: e.target.value })}
                    className="bg-[var(--bg-main)] px-3 py-2 rounded-xl border border-[var(--border-color)] text-xs text-primary"
                  >
                    <option value="critical">Critical</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-secondary">Assign Contractor</label>
                <select
                  value={newForm.contractor}
                  onChange={(e) => setNewForm({ ...newForm, contractor: e.target.value })}
                  className="bg-[var(--bg-main)] px-3 py-2 rounded-xl border border-[var(--border-color)] text-xs text-primary"
                >
                  {contractors.map((c) => (
                    <option key={c.id} value={c.name}>{c.name} ({c.area})</option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-secondary">Description</label>
                <textarea
                  required
                  rows={3}
                  value={newForm.description}
                  onChange={(e) => setNewForm({ ...newForm, description: e.target.value })}
                  placeholder="Describe road defect size, lane location, and safety impact..."
                  className="bg-[var(--bg-main)] px-3 py-2 rounded-xl border border-[var(--border-color)] text-xs text-primary resize-none"
                />
              </div>

              {modalError && (
                <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-500">
                  {modalError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-[var(--border-color)] text-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReport}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 disabled:opacity-50"
                  style={{ background: 'linear-gradient(135deg, #FF6B00, #FF7A1A)' }}
                >
                  <Check className="w-4 h-4" /> {submittingReport ? 'Submitting...' : 'Submit Report'}
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
