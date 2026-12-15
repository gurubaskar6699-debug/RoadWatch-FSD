import { apiRequest } from './client'

export async function getNearbyFacilities(lat, lng, limit = 5, facilityType = null) {
  const params = new URLSearchParams({
    lat: String(lat),
    lng: String(lng),
    limit: String(limit),
  })
  if (facilityType) {
    params.set('facility_type', facilityType)
  }
  return apiRequest(`/api/facilities/nearby?${params.toString()}`)
}

export async function estimateRoute(originLat, originLng, destLat, destLng) {
  const params = new URLSearchParams({
    origin_lat: String(originLat),
    origin_lng: String(originLng),
    dest_lat: String(destLat),
    dest_lng: String(destLng),
  })
  return apiRequest(`/api/routes/estimate?${params.toString()}`, { timeoutMs: 15000 })
}
