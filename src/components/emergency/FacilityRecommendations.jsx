import React from 'react'
import { Building2, Clock, Info, Navigation, Phone, ShieldAlert } from 'lucide-react'

const FACILITY_FILTERS = [
  { value: '', label: 'All Facilities' },
  { value: 'trauma_hospital', label: 'Trauma Centers' },
  { value: 'hospital', label: 'Hospitals' },
  { value: 'emergency_care', label: 'Emergency Care' },
]

export default function FacilityRecommendations({
  nearbyData,
  selectedFacilityId,
  onSelectFacility,
  loading = false,
  facilityTypeFilter = '',
  onChangeFilter,
}) {
  const recommendations = nearbyData?.recommendations || []

  return (
    <div className="glass-card p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            <Building2 size={17} className="text-emerald-500" />
            Nearby Care Facility Recommendations
          </h3>
          <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
            Ranked using road travel estimates (when available) and facility capabilities. Bed/ICU availability is strictly shown as Unknown unless verified.
          </p>
        </div>

        {onChangeFilter && (
          <div className="flex flex-wrap gap-1.5">
            {FACILITY_FILTERS.map((f) => (
              <button
                key={f.value || 'all'}
                type="button"
                onClick={() => onChangeFilter(f.value)}
                className="text-[11px] font-semibold px-2.5 py-1 rounded-lg border cursor-pointer transition-all"
                style={{
                  background: facilityTypeFilter === f.value ? 'rgba(59, 130, 246, 0.14)' : 'var(--elevated-surface)',
                  color: facilityTypeFilter === f.value ? '#3B82F6' : 'var(--text-secondary)',
                  borderColor: facilityTypeFilter === f.value ? '#3B82F6' : 'var(--border-color)',
                }}
              >
                {f.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {nearbyData?.sample_data_notice && (
        <div
          className="p-3 rounded-xl border text-[11px] flex items-start gap-2"
          style={{
            background: 'rgba(59, 130, 246, 0.08)',
            borderColor: 'rgba(59, 130, 246, 0.25)',
            color: 'var(--text-secondary)',
          }}
        >
          <Info size={14} className="text-blue-500 mt-0.5 flex-shrink-0" />
          <div>
            <strong style={{ color: 'var(--text-primary)' }}>Facility Data Source Disclosure:</strong>{' '}
            {nearbyData.sample_data_notice}
          </div>
        </div>
      )}

      {loading ? (
        <div className="py-8 text-center text-xs" style={{ color: 'var(--text-secondary)' }}>
          Querying nearby facilities and estimating road routes...
        </div>
      ) : recommendations.length === 0 ? (
        <div className="py-6 text-center text-xs" style={{ color: 'var(--text-secondary)' }}>
          No facility recommendations loaded yet. Select an incident or check backend connectivity.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {recommendations.map((rec) => {
            const fac = rec.facility
            const selected = fac.id === selectedFacilityId
            const osrmVerified = rec.route_status === 'osrm_verified'
            return (
              <div
                key={fac.id}
                onClick={() => onSelectFacility?.(fac.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onSelectFacility?.(fac.id)
                  }
                }}
                className="p-4 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-3"
                style={{
                  background: selected ? 'rgba(16, 185, 129, 0.08)' : 'var(--elevated-surface)',
                  borderColor: selected ? '#10B981' : 'var(--border-color)',
                }}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                        {fac.name}
                      </div>
                      <div className="text-[11px] flex items-center gap-1.5 mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                        <span>{fac.area}</span>
                        <span>•</span>
                        <span className="capitalize">{String(fac.facility_type).replaceAll('_', ' ')}</span>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      {fac.is_sample_data && (
                        <span
                          className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                          style={{ background: 'rgba(251, 191, 36, 0.16)', color: '#D97706' }}
                        >
                          SAMPLE DATA
                        </span>
                      )}
                      <span
                        className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                        style={{ background: 'rgba(100, 116, 139, 0.16)', color: 'var(--text-secondary)' }}
                      >
                        Beds: {fac.availability_status || 'Unknown'}
                      </span>
                    </div>
                  </div>

                  {/* Distance + ETA */}
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div className="p-2 rounded-xl border" style={{ borderColor: 'var(--border-color)' }}>
                      <div className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                        <Navigation size={10} className="inline mr-1" />
                        {osrmVerified ? 'Road Distance (OSRM)' : 'Road Distance Unavailable'}
                      </div>
                      <div className="text-xs font-bold mt-0.5" style={{ color: osrmVerified ? '#10B981' : '#F59E0B' }}>
                        {osrmVerified && rec.road_distance_km != null
                          ? `${rec.road_distance_km} km`
                          : `Ref: ${rec.straight_line_reference_km} km (straight-line)`}
                      </div>
                    </div>
                    <div className="p-2 rounded-xl border" style={{ borderColor: 'var(--border-color)' }}>
                      <div className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                        <Clock size={10} className="inline mr-1" />
                        Est. Drive Time
                      </div>
                      <div className="text-xs font-bold mt-0.5" style={{ color: 'var(--text-primary)' }}>
                        {osrmVerified && rec.estimated_travel_minutes != null
                          ? `~${rec.estimated_travel_minutes} min`
                          : 'Unavailable (Fallback)'}
                      </div>
                    </div>
                  </div>

                  {/* Capabilities */}
                  <div className="flex flex-wrap gap-1">
                    {(fac.capabilities || []).map((cap) => (
                      <span
                        key={cap}
                        className="text-[10px] px-2 py-0.5 rounded-md border"
                        style={{ borderColor: 'var(--border-color)', color: 'var(--text-secondary)' }}
                      >
                        {cap}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-2 border-t text-[10px] space-y-1" style={{ borderColor: 'var(--border-color)', color: 'var(--text-secondary)' }}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1">
                      <Phone size={10} /> {fac.phone_display}
                    </span>
                    <span className="truncate">{fac.data_source}</span>
                  </div>
                  <div className="flex items-start gap-1 text-amber-500">
                    <ShieldAlert size={11} className="mt-0.5 flex-shrink-0" />
                    <span>{rec.acceptance_disclaimer}</span>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
