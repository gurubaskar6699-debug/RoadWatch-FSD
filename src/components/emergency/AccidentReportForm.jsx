import React, { useState } from 'react'
import { AlertTriangle, MapPin, Send, ShieldAlert } from 'lucide-react'

const INCIDENT_CATEGORIES = [
  { value: 'collision', label: 'Vehicle Collision' },
  { value: 'multi_vehicle_pileup', label: 'Multi-Vehicle Pileup' },
  { value: 'pedestrian_hit', label: 'Pedestrian Impact' },
  { value: 'two_wheeler_crash', label: 'Two-Wheeler Crash' },
  { value: 'rollover', label: 'Vehicle Rollover' },
  { value: 'heavy_vehicle_crash', label: 'Heavy Vehicle / Truck Crash' },
  { value: 'road_debris', label: 'Severe Road Debris / Obstruction' },
  { value: 'other', label: 'Other Road Emergency' },
]

const INJURY_LEVELS = [
  { value: 'critical_life_threatening', label: 'Critical / Life-Threatening Reported' },
  { value: 'severe', label: 'Severe Injuries Reported' },
  { value: 'moderate', label: 'Moderate Injuries Reported' },
  { value: 'minor', label: 'Minor Injuries Reported' },
  { value: 'none', label: 'No Injuries Reported' },
  { value: 'unknown', label: 'Unknown / Unverified' },
]

const BLOCKAGE_OPTIONS = [
  { value: 'full_carriageway', label: 'Full Carriageway Blocked' },
  { value: 'partial_lane', label: 'Partial Lane Blocked' },
  { value: 'none', label: 'Traffic Moving / No Blockage' },
  { value: 'unknown', label: 'Unknown' },
]

const HAZARD_OPTIONS = [
  { id: 'trapped_occupants', label: 'Trapped Occupants' },
  { id: 'fuel_leak', label: 'Fuel / Oil Leak' },
  { id: 'fire_smoke', label: 'Fire or Smoke' },
  { id: 'downed_power_line', label: 'Downed Power Line' },
  { id: 'chemical_spill', label: 'Hazardous Cargo Spill' },
  { id: 'poor_visibility', label: 'Poor Visibility / Fog' },
  { id: 'heavy_traffic_exposure', label: 'Heavy Traffic Exposure' },
]

const LOCATION_PRESETS = [
  { label: 'Silk Board Junction, Bengaluru', lat: 12.9177, lng: 77.6238 },
  { label: 'ORR Bellandur Flyover, Bengaluru', lat: 12.9279, lng: 77.6762 },
  { label: 'Hebbal Flyover Ramp, Bengaluru', lat: 13.0358, lng: 77.597 },
  { label: 'Electronic City Elevated Hwy, Bengaluru', lat: 12.8452, lng: 77.6602 },
]

export default function AccidentReportForm({ onSubmit, submitting = false, backendStatus = 'offline' }) {
  const [incidentType, setIncidentType] = useState('collision')
  const [locationLabel, setLocationLabel] = useState('Silk Board Junction, Bengaluru')
  const [latitude, setLatitude] = useState('12.9177')
  const [longitude, setLongitude] = useState('77.6238')
  const [description, setDescription] = useState('')
  const [peopleInvolved, setPeopleInvolved] = useState('2')
  const [injurySeverity, setInjurySeverity] = useState('severe')
  const [roadBlockage, setRoadBlockage] = useState('partial_lane')
  const [immediateHazards, setImmediateHazards] = useState(['fuel_leak'])
  const [reporterContact, setReporterContact] = useState('')
  const [isSimulated, setIsSimulated] = useState(true)
  const [validationError, setValidationError] = useState('')

  const toggleHazard = (hazardId) => {
    setImmediateHazards((prev) =>
      prev.includes(hazardId) ? prev.filter((item) => item !== hazardId) : [...prev, hazardId]
    )
  }

  const applyPreset = (preset) => {
    setLocationLabel(preset.label)
    setLatitude(String(preset.lat))
    setLongitude(String(preset.lng))
    setValidationError('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setValidationError('')

    const latNum = Number(latitude)
    const lngNum = Number(longitude)
    const peopleNum = Number(peopleInvolved)

    if (!locationLabel.trim() || locationLabel.trim().length < 2) {
      setValidationError('Location description must be at least 2 characters.')
      return
    }
    if (!Number.isFinite(latNum) || latNum < -90 || latNum > 90) {
      setValidationError('Latitude must be a valid number between -90 and 90.')
      return
    }
    if (!Number.isFinite(lngNum) || lngNum < -180 || lngNum > 180) {
      setValidationError('Longitude must be a valid number between -180 and 180.')
      return
    }
    if (!description.trim() || description.trim().length < 5) {
      setValidationError('Accident description must be at least 5 characters.')
      return
    }
    if (!Number.isInteger(peopleNum) || peopleNum < 1 || peopleNum > 500) {
      setValidationError('People involved must be a whole number between 1 and 500.')
      return
    }

    const payload = {
      incident_type: incidentType,
      latitude: latNum,
      longitude: lngNum,
      location_label: locationLabel.trim(),
      description: description.trim(),
      reported_injury_severity: injurySeverity,
      people_involved: peopleNum,
      road_blockage: roadBlockage,
      immediate_hazards: immediateHazards,
      reporter_contact: reporterContact.trim() || null,
      is_simulated: isSimulated,
      auto_assess_priority: true,
    }

    const res = await onSubmit(payload)
    if (res?.ok) {
      setDescription('')
      setReporterContact('')
    } else if (res?.error) {
      setValidationError(res.error)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="glass-card p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            <ShieldAlert size={18} className="text-red-500" />
            Structured Accident Intake & Coordinate Reporting
          </h3>
          <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
            Submit structured accident context for explainable triage and nearby care routing. Avoid entering sensitive personal medical or identity numbers.
          </p>
        </div>
        <span
          className="text-[11px] font-semibold px-2.5 py-1 rounded-full border"
          style={{
            background: backendStatus === 'connected' ? 'rgba(16, 185, 129, 0.12)' : 'rgba(251, 191, 36, 0.14)',
            color: backendStatus === 'connected' ? '#10B981' : '#D97706',
            borderColor: backendStatus === 'connected' ? 'rgba(16, 185, 129, 0.35)' : 'rgba(251, 191, 36, 0.35)',
          }}
        >
          {backendStatus === 'connected' ? 'Backend SQLite Mode' : 'Local Fallback Mode'}
        </span>
      </div>

      {/* Location Presets */}
      <div>
        <span className="block text-[11px] font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--text-secondary)' }}>
          Quick Corridor Coordinates
        </span>
        <div className="flex flex-wrap gap-2">
          {LOCATION_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => applyPreset(preset)}
              className="text-xs px-2.5 py-1.5 rounded-lg border transition-all cursor-pointer hover:border-blue-500/40"
              style={{
                background: locationLabel === preset.label ? 'rgba(59, 130, 246, 0.12)' : 'var(--elevated-surface)',
                borderColor: locationLabel === preset.label ? '#3B82F6' : 'var(--border-color)',
                color: 'var(--text-primary)',
              }}
            >
              <MapPin size={11} className="inline mr-1 text-blue-500" />
              {preset.label.split(',')[0]}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
            Accident Category *
          </label>
          <select
            value={incidentType}
            onChange={(e) => setIncidentType(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none"
            style={{ background: 'var(--elevated-surface)', borderColor: 'var(--border-color)', color: 'var(--text-primary)' }}
          >
            {INCIDENT_CATEGORIES.map((cat) => (
              <option key={cat.value} value={cat.value}>
                {cat.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
            Reported Injury Severity *
          </label>
          <select
            value={injurySeverity}
            onChange={(e) => setInjurySeverity(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none"
            style={{ background: 'var(--elevated-surface)', borderColor: 'var(--border-color)', color: 'var(--text-primary)' }}
          >
            {INJURY_LEVELS.map((lvl) => (
              <option key={lvl.value} value={lvl.value}>
                {lvl.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
            Road Blockage Status *
          </label>
          <select
            value={roadBlockage}
            onChange={(e) => setRoadBlockage(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none"
            style={{ background: 'var(--elevated-surface)', borderColor: 'var(--border-color)', color: 'var(--text-primary)' }}
          >
            {BLOCKAGE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2 lg:col-span-1">
          <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
            Location / Landmark *
          </label>
          <input
            type="text"
            value={locationLabel}
            onChange={(e) => setLocationLabel(e.target.value)}
            placeholder="e.g., Silk Board Flyover, Bengaluru"
            className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none"
            style={{ background: 'var(--elevated-surface)', borderColor: 'var(--border-color)', color: 'var(--text-primary)' }}
            required
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              Latitude *
            </label>
            <input
              type="number"
              step="any"
              value={latitude}
              onChange={(e) => setLatitude(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none"
              style={{ background: 'var(--elevated-surface)', borderColor: 'var(--border-color)', color: 'var(--text-primary)' }}
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              Longitude *
            </label>
            <input
              type="number"
              step="any"
              value={longitude}
              onChange={(e) => setLongitude(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none"
              style={{ background: 'var(--elevated-surface)', borderColor: 'var(--border-color)', color: 'var(--text-primary)' }}
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              People Involved *
            </label>
            <input
              type="number"
              min={1}
              max={500}
              value={peopleInvolved}
              onChange={(e) => setPeopleInvolved(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none"
              style={{ background: 'var(--elevated-surface)', borderColor: 'var(--border-color)', color: 'var(--text-primary)' }}
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              Callback (Optional)
            </label>
            <input
              type="text"
              maxLength={80}
              value={reporterContact}
              onChange={(e) => setReporterContact(e.target.value)}
              placeholder="Optional callback #"
              className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none"
              style={{ background: 'var(--elevated-surface)', borderColor: 'var(--border-color)', color: 'var(--text-primary)' }}
            />
          </div>
        </div>
      </div>

      {/* Immediate Hazards */}
      <div>
        <span className="block text-xs font-semibold mb-2" style={{ color: 'var(--text-secondary)' }}>
          Immediate Hazards Observed
        </span>
        <div className="flex flex-wrap gap-2">
          {HAZARD_OPTIONS.map((hazard) => {
            const active = immediateHazards.includes(hazard.id)
            return (
              <button
                key={hazard.id}
                type="button"
                onClick={() => toggleHazard(hazard.id)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer"
                style={{
                  background: active ? 'rgba(239, 68, 68, 0.14)' : 'var(--elevated-surface)',
                  color: active ? '#EF4444' : 'var(--text-secondary)',
                  borderColor: active ? 'rgba(239, 68, 68, 0.4)' : 'var(--border-color)',
                }}
              >
                {hazard.label}
              </button>
            )
          })}
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
          Accident Description *
        </label>
        <textarea
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Describe vehicle count, visible injuries, lane blockage, and landmarks (min 5 characters)..."
          className="w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none"
          style={{ background: 'var(--elevated-surface)', borderColor: 'var(--border-color)', color: 'var(--text-primary)' }}
          required
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <label className="flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
          <input
            type="checkbox"
            checked={isSimulated}
            onChange={(e) => setIsSimulated(e.target.checked)}
            className="rounded"
          />
          Mark as Simulated Hackathon Exercise Record
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="px-5 py-2.5 rounded-xl text-xs font-bold text-white flex items-center gap-2 cursor-pointer transition-all disabled:opacity-60"
          style={{ background: 'linear-gradient(135deg, #EF4444, #FF7A1A)' }}
        >
          <Send size={14} />
          {submitting ? 'Submitting & Assessing Priority...' : 'Submit Accident & Run Priority Engine'}
        </button>
      </div>

      {validationError && (
        <div
          className="p-3 rounded-xl border text-xs font-medium flex items-center gap-2"
          style={{
            background: 'rgba(239, 68, 68, 0.1)',
            borderColor: 'rgba(239, 68, 68, 0.35)',
            color: '#EF4444',
          }}
        >
          <AlertTriangle size={14} className="flex-shrink-0" />
          <span>{validationError}</span>
        </div>
      )}
    </form>
  )
}
