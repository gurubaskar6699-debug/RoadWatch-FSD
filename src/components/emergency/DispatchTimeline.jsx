import React, { useState } from 'react'
import { AlertCircle, ArrowRight, CheckCircle2, Clock, Lock, ShieldCheck, Siren, UserCheck } from 'lucide-react'

const DEFAULT_STAGES = [
  'SOS Triggered',
  'Triage',
  'Responder Assigned',
  'En Route',
  'On Scene',
  'Hospital Handover',
  'Resolved',
]

export default function DispatchTimeline({
  dispatch,
  events = [],
  selectedIncident,
  selectedFacility,
  routeEstimate,
  loading = false,
  canOperate = false,
  operatorIdentity = null,
  authError = null,
  onCreateDispatch,
  onAdvanceStage,
  stages = DEFAULT_STAGES,
}) {
  const [humanConfirmed, setHumanConfirmed] = useState(false)
  const [noteInput, setNoteInput] = useState('')

  const currentStageIndex = dispatch
    ? stages.indexOf(dispatch.current_stage)
    : -1
  const isResolved = dispatch?.current_stage === 'Resolved'
  const isSimulatedIncident = Boolean(selectedIncident?.is_simulated)
  const nextStage =
    dispatch && currentStageIndex >= 0 && currentStageIndex < stages.length - 1
      ? stages[currentStageIndex + 1]
      : null

  const handleConfirmDispatch = async (e) => {
    e.preventDefault()
    if (!canOperate || !selectedIncident?.id || !humanConfirmed) return
    const res = await onCreateDispatch({
      incident_id: selectedIncident.id,
      facility_id: selectedFacility?.id || null,
      human_confirmed: humanConfirmed,
      event_note: noteInput.trim() || null,
      is_simulated: isSimulatedIncident,
      estimated_distance_km: routeEstimate?.road_distance_km ?? null,
      estimated_duration_min: routeEstimate?.estimated_travel_minutes ?? null,
      route_source: routeEstimate?.route_status || 'manual_fallback',
    })
    if (res?.ok) {
      setNoteInput('')
      setHumanConfirmed(false)
    }
  }

  const handleAdvance = async () => {
    if (!canOperate || !dispatch?.id || isResolved) return
    const res = await onAdvanceStage(dispatch.id, {
      event_note: noteInput.trim() || null,
    })
    if (res?.ok) {
      setNoteInput('')
    }
  }

  return (
    <div className="glass-card p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            <Siren size={17} className="text-orange-500" />
            Human-Confirmed Dispatch & Persistent Event History
          </h3>
          <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
            Requires explicit human operator confirmation before initiating a simulated dispatch record. Does not contact real emergency services.
          </p>
        </div>

        {dispatch && (
          <div className="flex items-center gap-2">
            <span
              className="text-[11px] font-bold px-2.5 py-1 rounded-full"
              style={{
                background: dispatch.is_simulated ? 'rgba(255, 122, 26, 0.15)' : 'rgba(16, 185, 129, 0.15)',
                color: dispatch.is_simulated ? '#FF7A1A' : '#10B981',
              }}
            >
              {dispatch.is_simulated ? 'SIMULATED DISPATCH' : 'GENUINE RECORD · PROTOTYPE'}
            </span>
            <span
              className="text-[11px] font-bold px-2.5 py-1 rounded-full"
              style={{
                background: isResolved ? 'rgba(16, 185, 129, 0.15)' : 'rgba(59, 130, 246, 0.15)',
                color: isResolved ? '#10B981' : '#3B82F6',
              }}
            >
              {dispatch.id} • {dispatch.current_stage}
            </span>
          </div>
        )}
      </div>

      {authError && (
        <div
          role="alert"
          className="px-3.5 py-2.5 rounded-xl border text-xs flex items-center gap-2"
          style={{
            background: 'rgba(239, 68, 68, 0.1)',
            borderColor: 'rgba(239, 68, 68, 0.35)',
            color: '#EF4444',
          }}
        >
          <AlertCircle size={14} className="flex-shrink-0" />
          <span>{authError}</span>
        </div>
      )}

      {!selectedIncident ? (
        <div className="text-xs py-4" style={{ color: 'var(--text-secondary)' }}>
          Create or select a backend-persisted incident first to initiate human-confirmed dispatch tracking.
        </div>
      ) : !canOperate && !dispatch ? (
        <div
          className="p-4 rounded-2xl border flex items-start gap-3 text-xs"
          style={{ background: 'var(--elevated-surface)', borderColor: 'rgba(255, 122, 26, 0.3)', color: 'var(--text-primary)' }}
        >
          <Lock size={16} className="text-amber-500 mt-0.5 flex-shrink-0" />
          <div>
            <div className="font-bold">Operator Sign-In Required for Dispatch Coordination</div>
            <p className="mt-1" style={{ color: 'var(--text-secondary)' }}>
              Sign in above using your authorized RoadSOS operator credentials to confirm and initiate dispatch or inspect persistent audit logs for {selectedIncident.id}.
            </p>
          </div>
        </div>
      ) : !dispatch ? (
        <form
          onSubmit={handleConfirmDispatch}
          className="p-4 rounded-2xl border space-y-4"
          style={{ background: 'var(--elevated-surface)', borderColor: 'var(--border-color)' }}
        >
          <div className="text-xs font-semibold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            <UserCheck size={15} className="text-blue-500" />
            Step 5: Mandatory Human Operator Confirmation for {selectedIncident.id}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                Authenticated Operator (Server-Attributed)
              </label>
              <div
                className="w-full px-3 py-2 rounded-xl border font-semibold"
                style={{ background: 'var(--bg-card)', borderColor: 'var(--border-color)', color: 'var(--text-primary)' }}
              >
                {operatorIdentity || 'Authenticated Operator'}
              </div>
            </div>
            <div>
              <label className="block font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                Selected Destination Facility
              </label>
              <div
                className="px-3 py-2 rounded-xl border truncate"
                style={{ background: 'var(--bg-card)', borderColor: 'var(--border-color)', color: 'var(--text-primary)' }}
              >
                {selectedFacility ? `${selectedFacility.name} (Sample)` : 'No facility selected yet'}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
              Initial Dispatch Note (Optional)
            </label>
            <input
              type="text"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="e.g., Operator reviewed hazard details and confirmed simulated unit assignment."
              className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
              style={{ background: 'var(--bg-card)', borderColor: 'var(--border-color)', color: 'var(--text-primary)' }}
            />
          </div>

          <label className="flex items-start gap-2.5 text-xs cursor-pointer" style={{ color: 'var(--text-primary)' }}>
            <input
              type="checkbox"
              checked={humanConfirmed}
              onChange={(e) => setHumanConfirmed(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              I confirm human review of incident priority and facility routing, and understand this initiates{' '}
              {isSimulatedIncident ? (
                <strong>a simulated coordination dispatch</strong>
              ) : (
                <strong>a genuine prototype coordination record</strong>
              )}{' '}
              without contacting real ambulances or hospitals.
            </span>
          </label>

          <button
            type="submit"
            disabled={!humanConfirmed || loading}
            className="px-5 py-2.5 rounded-xl text-xs font-bold text-white flex items-center gap-2 cursor-pointer disabled:opacity-45"
            style={{ background: 'linear-gradient(135deg, #2563EB, #10B981)' }}
          >
            <ShieldCheck size={15} />
            {loading
              ? 'Creating Persistent Dispatch...'
              : isSimulatedIncident
              ? 'Confirm & Initiate Simulated Dispatch'
              : 'Confirm & Initiate Dispatch Coordination'}
          </button>
        </form>
      ) : (
        <div className="space-y-4">
          {/* 7-Stage Progress Pills */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
            {stages.map((stage, idx) => {
              const done = idx <= currentStageIndex
              const current = idx === currentStageIndex
              return (
                <div
                  key={stage}
                  className="p-2.5 rounded-xl border text-center transition-all"
                  style={{
                    background: current
                      ? 'rgba(59, 130, 246, 0.14)'
                      : done
                      ? 'rgba(16, 185, 129, 0.1)'
                      : 'var(--elevated-surface)',
                    borderColor: current ? '#3B82F6' : done ? 'rgba(16, 185, 129, 0.4)' : 'var(--border-color)',
                  }}
                >
                  <div className="text-[10px] font-bold" style={{ color: done ? '#10B981' : 'var(--text-secondary)' }}>
                    Stage {idx + 1}
                  </div>
                  <div className="text-[11px] font-semibold mt-0.5 leading-tight" style={{ color: 'var(--text-primary)' }}>
                    {stage}
                  </div>
                </div>
              )
            })}
          </div>

          {/* Advance Control */}
          {!isResolved ? (
            <div
              className="p-3.5 rounded-xl border flex flex-wrap items-center gap-3"
              style={{ background: 'var(--elevated-surface)', borderColor: 'var(--border-color)' }}
            >
              <input
                type="text"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder={`Optional audit note for "${nextStage}"...`}
                className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border text-xs outline-none"
                style={{ background: 'var(--bg-card)', borderColor: 'var(--border-color)', color: 'var(--text-primary)' }}
              />
              <button
                type="button"
                onClick={handleAdvance}
                disabled={loading || !canOperate}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                style={{ background: 'linear-gradient(135deg, #2563EB, #FF7A1A)' }}
              >
                {!canOperate ? <Lock size={14} /> : null}
                {loading
                  ? 'Updating...'
                  : canOperate
                  ? `Advance to ${nextStage}`
                  : `Sign In to Advance (${nextStage})`}
                {canOperate && <ArrowRight size={14} />}
              </button>
            </div>
          ) : (
            <div
              className="p-3 rounded-xl border text-xs font-semibold flex items-center gap-2"
              style={{
                background: 'rgba(16, 185, 129, 0.1)',
                borderColor: 'rgba(16, 185, 129, 0.35)',
                color: '#10B981',
              }}
            >
              <CheckCircle2 size={15} />
              Dispatch {dispatch.id} completed Hospital Handover and is marked Resolved. Further transitions are locked.
            </div>
          )}

          {/* Event Timeline */}
          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              SQLite Persistent Dispatch Audit Trail ({events.length} events)
            </div>
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {events.map((ev) => (
                <div
                  key={ev.id}
                  className="p-3 rounded-xl border flex flex-wrap items-start justify-between gap-2 text-xs"
                  style={{ background: 'var(--elevated-surface)', borderColor: 'var(--border-color)' }}
                >
                  <div>
                    <span className="font-bold text-blue-500">{ev.stage}</span>
                    <p className="mt-0.5" style={{ color: 'var(--text-primary)' }}>
                      {ev.event_note}
                    </p>
                  </div>
                  <div className="text-[11px] flex items-center gap-1" style={{ color: 'var(--text-secondary)' }}>
                    <Clock size={11} />
                    {ev.timestamp ? new Date(ev.timestamp).toLocaleString() : '—'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
