import React from 'react'
import { AlertCircle, CheckCircle2, Lock, RefreshCw, Scale } from 'lucide-react'

const PRIORITY_COLORS = {
  CRITICAL: { bg: 'rgba(239, 68, 68, 0.15)', text: '#EF4444', border: 'rgba(239, 68, 68, 0.4)' },
  HIGH: { bg: 'rgba(255, 122, 26, 0.15)', text: '#FF7A1A', border: 'rgba(255, 122, 26, 0.4)' },
  MEDIUM: { bg: 'rgba(251, 191, 36, 0.15)', text: '#D97706', border: 'rgba(251, 191, 36, 0.4)' },
  LOW: { bg: 'rgba(16, 185, 129, 0.15)', text: '#10B981', border: 'rgba(16, 185, 129, 0.4)' },
}

export default function TriageResult({
  triage,
  onRecalculate,
  loading = false,
  sourceLabel = 'Rule-Based Priority Engine',
  canOperate = false,
}) {
  if (!triage) {
    return (
      <div className="glass-card p-6">
        <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
          <Scale size={17} className="text-blue-500" />
          Explainable Priority Assessment
        </div>
        <p className="text-xs mt-2" style={{ color: 'var(--text-secondary)' }}>
          Select or submit an incident to inspect rule-based priority scoring, weighted hazard factors, and operator review requirements.
        </p>
      </div>
    )
  }

  const level = String(triage.priority_level || 'MEDIUM').toUpperCase()
  const palette = PRIORITY_COLORS[level] || PRIORITY_COLORS.MEDIUM

  return (
    <div className="glass-card p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-base font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <Scale size={17} className="text-blue-500" />
              Explainable Priority Assessment
            </h3>
            <span
              className="text-xs font-extrabold px-2.5 py-0.5 rounded-full border"
              style={{ background: palette.bg, color: palette.text, borderColor: palette.border }}
            >
              {level} ({triage.score ?? 0} pts)
            </span>
            <span
              className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
              style={{ background: 'rgba(59, 130, 246, 0.12)', color: '#3B82F6' }}
            >
              {sourceLabel}
            </span>
          </div>
          <p className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>
            Assessed at:{' '}
            {triage.timestamp ? new Date(triage.timestamp).toLocaleString() : 'Current session'} |{' '}
            Human Review Required:{' '}
            <strong style={{ color: 'var(--text-primary)' }}>
              {triage.requires_human_review !== false ? 'Yes (Mandatory)' : 'Optional'}
            </strong>
          </p>
        </div>

        {onRecalculate && (
          <div className="flex flex-col items-end gap-1">
            <button
              type="button"
              onClick={onRecalculate}
              disabled={loading || !canOperate}
              title={!canOperate ? 'Operator sign-in required to run authenticated triage' : undefined}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 cursor-pointer hover:bg-white/5 disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ borderColor: 'var(--border-color)', color: 'var(--text-primary)' }}
            >
              {canOperate ? (
                <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              ) : (
                <Lock size={13} />
              )}
              {canOperate ? 'Re-run Triage' : 'Re-run Triage (Sign-In Required)'}
            </button>
            {!canOperate && (
              <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                Showing stored intake triage. Sign in as an operator to run authenticated re-triage.
              </span>
            )}
          </div>
        )}
      </div>

      {/* Reasons */}
      <div
        className="p-3.5 rounded-xl border space-y-1.5"
        style={{ background: 'var(--elevated-surface)', borderColor: 'var(--border-color)' }}
      >
        <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
          Decision Reasons
        </div>
        {(triage.reasons || []).map((reason, idx) => (
          <div key={idx} className="text-xs flex items-start gap-2" style={{ color: 'var(--text-primary)' }}>
            <CheckCircle2 size={13} className="text-blue-500 mt-0.5 flex-shrink-0" />
            <span>{reason}</span>
          </div>
        ))}
      </div>

      {/* Factors table */}
      {Array.isArray(triage.factors_considered) && triage.factors_considered.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                <th className="py-2 pr-3 font-semibold">Factor</th>
                <th className="py-2 pr-3 font-semibold">Observed Value</th>
                <th className="py-2 pr-3 font-semibold">Score</th>
                <th className="py-2 font-semibold">Rationale</th>
              </tr>
            </thead>
            <tbody>
              {triage.factors_considered.map((factor, idx) => (
                <tr key={idx} style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td className="py-2 pr-3 font-semibold capitalize" style={{ color: 'var(--text-primary)' }}>
                    {String(factor.factor || '').replaceAll('_', ' ')}
                  </td>
                  <td className="py-2 pr-3" style={{ color: 'var(--text-secondary)' }}>
                    {Array.isArray(factor.value) ? factor.value.join(', ') || 'none' : String(factor.value)}
                  </td>
                  <td className="py-2 pr-3 font-bold" style={{ color: palette.text }}>
                    +{factor.points}
                  </td>
                  <td className="py-2" style={{ color: 'var(--text-secondary)' }}>
                    {factor.rationale}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Non-clinical disclaimer */}
      <div
        className="p-3 rounded-xl border text-[11px] flex items-start gap-2"
        style={{
          background: 'rgba(251, 191, 36, 0.08)',
          borderColor: 'rgba(251, 191, 36, 0.3)',
          color: 'var(--text-secondary)',
        }}
      >
        <AlertCircle size={14} className="text-amber-500 mt-0.5 flex-shrink-0" />
        <span>
          {triage.disclaimer ||
            'Operational decision-support aid based on deterministic rules. Not a medical diagnosis or validated clinical triage system.'}
        </span>
      </div>
    </div>
  )
}
