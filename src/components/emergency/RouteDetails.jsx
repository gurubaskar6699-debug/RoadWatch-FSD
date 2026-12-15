import React, { useEffect, useRef } from 'react'
import L from 'leaflet'
import { AlertTriangle, Clock, Map as MapIcon, Navigation, RefreshCw, Route } from 'lucide-react'

function createMarkerIcon(color, label) {
  return L.divIcon({
    className: 'roadsos-custom-marker',
    html: `<div style="
      display:flex;align-items:center;justify-content:center;
      width:28px;height:28px;border-radius:9999px;
      background:${color};color:#fff;font-size:11px;font-weight:800;
      border:2px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,0.35);
    ">${label}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  })
}

export default function RouteDetails({
  incident,
  facility,
  routeEstimate,
  loading = false,
  onRefreshRoute,
  heightClass = 'h-72',
  extraIncidents = [],
  extraFacilities = [],
}) {
  const mapContainerRef = useRef(null)
  const mapInstanceRef = useRef(null)
  const overlayLayerRef = useRef(null)

  const incLat = incident?.latitude ?? incident?.lat
  const incLng = incident?.longitude ?? incident?.lng
  const facLat = facility?.latitude ?? facility?.lat
  const facLng = facility?.longitude ?? facility?.lng

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return

    const defaultCenter = [
      Number.isFinite(Number(incLat)) ? Number(incLat) : 12.9716,
      Number.isFinite(Number(incLng)) ? Number(incLng) : 77.5946,
    ]

    const map = L.map(mapContainerRef.current, {
      center: defaultCenter,
      zoom: 13,
      zoomControl: true,
    })

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map)

    const layerGroup = L.layerGroup().addTo(map)
    mapInstanceRef.current = map
    overlayLayerRef.current = layerGroup

    return () => {
      map.remove()
      mapInstanceRef.current = null
      overlayLayerRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapInstanceRef.current
    const layerGroup = overlayLayerRef.current
    if (!map || !layerGroup) return

    layerGroup.clearLayers()
    const boundsPoints = []

    const hasInc = Number.isFinite(Number(incLat)) && Number.isFinite(Number(incLng))
    const hasFac = Number.isFinite(Number(facLat)) && Number.isFinite(Number(facLng))

    if (hasInc) {
      const point = [Number(incLat), Number(incLng)]
      boundsPoints.push(point)
      L.marker(point, { icon: createMarkerIcon('#EF4444', 'INC') })
        .bindPopup(
          `<strong>Selected Incident</strong><br/>${incident?.location_label || incident?.area || incident?.title || 'Incident Coordinate'}<br/>${point[0].toFixed(4)}, ${point[1].toFixed(4)}`
        )
        .addTo(layerGroup)
    }

    extraIncidents.forEach((other) => {
      const oLat = other?.latitude ?? other?.lat
      const oLng = other?.longitude ?? other?.lng
      if (!Number.isFinite(Number(oLat)) || !Number.isFinite(Number(oLng))) return
      if (other?.id && incident?.id && String(other.id) === String(incident.id)) return
      const pt = [Number(oLat), Number(oLng)]
      boundsPoints.push(pt)
      L.marker(pt, { icon: createMarkerIcon('#FF7A1A', 'ACC') })
        .bindPopup(`<strong>${other.title || other.location_label || other.id}</strong><br/>Accident / Incident Marker`)
        .addTo(layerGroup)
    })

    extraFacilities.forEach((recFac) => {
      const f = recFac?.facility || recFac
      const fLat = f?.latitude ?? f?.lat
      const fLng = f?.longitude ?? f?.lng
      if (!Number.isFinite(Number(fLat)) || !Number.isFinite(Number(fLng))) return
      if (f?.id && facility?.id && String(f.id) === String(facility.id)) return
      const pt = [Number(fLat), Number(fLng)]
      boundsPoints.push(pt)
      L.marker(pt, { icon: createMarkerIcon('#3B82F6', 'H') })
        .bindPopup(`<strong>${f.name}</strong><br/>${f.area || ''} (Sample Data)`)
        .addTo(layerGroup)
    })

    if (hasFac) {
      const point = [Number(facLat), Number(facLng)]
      boundsPoints.push(point)
      L.marker(point, { icon: createMarkerIcon('#10B981', 'CARE') })
        .bindPopup(
          `<strong>${facility?.name || 'Recommended Facility'}</strong><br/>${facility?.area || ''} (Sample Data)<br/>Availability: ${facility?.availability_status || 'Unknown'}`
        )
        .addTo(layerGroup)
    }

    const osrmVerified =
      routeEstimate?.route_status === 'osrm_verified' &&
      Array.isArray(routeEstimate?.geometry) &&
      routeEstimate.geometry.length > 1

    if (osrmVerified) {
      const poly = L.polyline(routeEstimate.geometry, {
        color: '#2563EB',
        weight: 5,
        opacity: 0.9,
      }).addTo(layerGroup)
      poly.bindPopup(
        `<strong>OSRM Road Route</strong><br/>${routeEstimate.road_distance_km} km • ~${routeEstimate.estimated_travel_minutes} min`
      )
      routeEstimate.geometry.forEach((pt) => boundsPoints.push(pt))
    } else if (hasInc && hasFac) {
      L.polyline(
        [
          [Number(incLat), Number(incLng)],
          [Number(facLat), Number(facLng)],
        ],
        {
          color: '#F59E0B',
          weight: 3,
          dashArray: '8 8',
          opacity: 0.85,
        }
      )
        .bindPopup('Fallback Straight-Line Reference Only (NOT a road route)')
        .addTo(layerGroup)
    }

    if (boundsPoints.length >= 2) {
      map.fitBounds(boundsPoints, { padding: [36, 36], maxZoom: 15 })
    } else if (boundsPoints.length === 1) {
      map.setView(boundsPoints[0], 14)
    }
  }, [incLat, incLng, facLat, facLng, incident, facility, routeEstimate, extraIncidents, extraFacilities])

  const isOsrm = routeEstimate?.route_status === 'osrm_verified'

  return (
    <div className="glass-card p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            <Route size={17} className="text-blue-500" />
            OpenStreetMap & Road Route Estimation
          </h3>
          <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
            Road path and ETA computed via OSRM when available. Fallback reference lines are explicitly labeled as non-routed straight-line distances.
          </p>
        </div>

        {onRefreshRoute && (
          <button
            type="button"
            onClick={onRefreshRoute}
            disabled={loading || !facility || !incident}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            style={{ borderColor: 'var(--border-color)', color: 'var(--text-primary)' }}
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            Re-estimate Route
          </button>
        )}
      </div>

      {/* Interactive Leaflet OSM Container */}
      <div
        ref={mapContainerRef}
        className={`w-full ${heightClass} rounded-2xl overflow-hidden border relative z-0`}
        style={{ borderColor: 'var(--border-color)' }}
      />

      {/* Route Metrics */}
      {routeEstimate ? (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3 rounded-xl border" style={{ background: 'var(--elevated-surface)', borderColor: 'var(--border-color)' }}>
              <div className="text-[11px] flex items-center gap-1" style={{ color: 'var(--text-secondary)' }}>
                <Navigation size={12} /> Road Distance
              </div>
              <div className="text-sm font-bold mt-0.5" style={{ color: isOsrm ? '#2563EB' : '#F59E0B' }}>
                {isOsrm && routeEstimate.road_distance_km != null
                  ? `${routeEstimate.road_distance_km} km (OSRM)`
                  : 'Unavailable (Fallback)'}
              </div>
            </div>

            <div className="p-3 rounded-xl border" style={{ background: 'var(--elevated-surface)', borderColor: 'var(--border-color)' }}>
              <div className="text-[11px] flex items-center gap-1" style={{ color: 'var(--text-secondary)' }}>
                <Clock size={12} /> Estimated Road Time
              </div>
              <div className="text-sm font-bold mt-0.5" style={{ color: 'var(--text-primary)' }}>
                {isOsrm && routeEstimate.estimated_travel_minutes != null
                  ? `~${routeEstimate.estimated_travel_minutes} min (no live traffic)`
                  : 'Unavailable'}
              </div>
            </div>

            <div className="p-3 rounded-xl border" style={{ background: 'var(--elevated-surface)', borderColor: 'var(--border-color)' }}>
              <div className="text-[11px] flex items-center gap-1" style={{ color: 'var(--text-secondary)' }}>
                <MapIcon size={12} /> Straight-Line Ref.
              </div>
              <div className="text-sm font-bold mt-0.5" style={{ color: 'var(--text-primary)' }}>
                {routeEstimate.straight_line_reference_km} km
              </div>
            </div>
          </div>

          {!isOsrm && routeEstimate.fallback_reason && (
            <div
              className="p-3 rounded-xl border text-xs flex items-start gap-2"
              style={{
                background: 'rgba(245, 158, 11, 0.1)',
                borderColor: 'rgba(245, 158, 11, 0.35)',
                color: '#D97706',
              }}
            >
              <AlertTriangle size={15} className="mt-0.5 flex-shrink-0" />
              <div>
                <strong>Routing Provider Fallback Active:</strong> {routeEstimate.fallback_reason}. Displayed dashed line is straight-line reference only and NOT an actual drivable road route.
              </div>
            </div>
          )}

          <div
            className="p-3 rounded-xl border text-[11px]"
            style={{ background: 'var(--elevated-surface)', borderColor: 'var(--border-color)', color: 'var(--text-secondary)' }}
          >
            <strong>Service & Source Disclosure ({routeEstimate.data_source}):</strong>{' '}
            {routeEstimate.limitations}
          </div>
        </div>
      ) : (
        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
          Select an incident and a nearby facility above to load OSRM road route metrics.
        </p>
      )}
    </div>
  )
}
