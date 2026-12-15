// ===== DASHBOARD DATA =====
export const dashboardStats = [
  {
    id: 'incidents',
    title: 'Active Incidents',
    value: 47,
    change: -12,
    changeLabel: 'vs last month',
    icon: 'AlertTriangle',
    gradient: 'from-red-500 to-orange-500',
    sparkline: [30, 45, 38, 52, 48, 55, 47],
    status: 'warning'
  },
  {
    id: 'repairs',
    title: 'Roads Under Repair',
    value: 23,
    change: 8,
    changeLabel: 'new this week',
    icon: 'Wrench',
    gradient: 'from-blue-500 to-cyan-500',
    sparkline: [15, 18, 22, 19, 25, 21, 23],
    status: 'info'
  },
  {
    id: 'safety',
    title: 'City Safety Score',
    value: 87,
    suffix: '%',
    change: 3.2,
    changeLabel: 'improvement',
    icon: 'Shield',
    gradient: 'from-emerald-500 to-green-500',
    sparkline: [78, 80, 82, 84, 85, 86, 87],
    status: 'success'
  },
  {
    id: 'budget',
    title: 'Budget Transparency',
    value: 94,
    suffix: '%',
    change: 1.5,
    changeLabel: 'increase',
    icon: 'Eye',
    gradient: 'from-violet-500 to-purple-500',
    sparkline: [88, 89, 90, 91, 92, 93, 94],
    status: 'success'
  },
  {
    id: 'contractor',
    title: 'Contractor Rating',
    value: 4.6,
    suffix: '/5',
    change: 0.3,
    changeLabel: 'improvement',
    icon: 'Star',
    gradient: 'from-amber-500 to-yellow-500',
    sparkline: [4.0, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6],
    status: 'success'
  }
]

export const monthlyIncidents = [
  { month: 'Jan', incidents: 65, resolved: 52, pending: 13 },
  { month: 'Feb', incidents: 58, resolved: 49, pending: 9 },
  { month: 'Mar', incidents: 72, resolved: 61, pending: 11 },
  { month: 'Apr', incidents: 54, resolved: 48, pending: 6 },
  { month: 'May', incidents: 68, resolved: 59, pending: 9 },
  { month: 'Jun', incidents: 47, resolved: 42, pending: 5 },
  { month: 'Jul', incidents: 55, resolved: 50, pending: 5 },
  { month: 'Aug', incidents: 62, resolved: 54, pending: 8 },
  { month: 'Sep', incidents: 49, resolved: 45, pending: 4 },
  { month: 'Oct', incidents: 71, resolved: 63, pending: 8 },
  { month: 'Nov', incidents: 44, resolved: 41, pending: 3 },
  { month: 'Dec', incidents: 38, resolved: 36, pending: 2 }
]

export const areaDistribution = [
  { name: 'Downtown', value: 35, color: '#3B82F6' },
  { name: 'North Zone', value: 25, color: '#10B981' },
  { name: 'South Zone', value: 20, color: '#FF7A1A' },
  { name: 'East Zone', value: 12, color: '#8B5CF6' },
  { name: 'West Zone', value: 8, color: '#FBBF24' }
]

export const highRiskZones = [
  { zone: 'MG Road Junction', risk: 92, incidents: 15, type: 'Pothole Cluster' },
  { zone: 'Brigade Road', risk: 87, incidents: 12, type: 'Surface Damage' },
  { zone: 'Outer Ring Road', risk: 85, incidents: 18, type: 'Heavy Traffic' },
  { zone: 'Whitefield Main', risk: 78, incidents: 9, type: 'Waterlogging' },
  { zone: 'Silk Board', risk: 95, incidents: 22, type: 'Critical Damage' }
]

export const safetyMetrics = [
  { month: 'Jan', score: 78, target: 85 },
  { month: 'Feb', score: 80, target: 85 },
  { month: 'Mar', score: 79, target: 85 },
  { month: 'Apr', score: 82, target: 85 },
  { month: 'May', score: 84, target: 85 },
  { month: 'Jun', score: 83, target: 85 },
  { month: 'Jul', score: 85, target: 88 },
  { month: 'Aug', score: 86, target: 88 },
  { month: 'Sep', score: 87, target: 88 },
  { month: 'Oct', score: 86, target: 88 },
  { month: 'Nov', score: 88, target: 90 },
  { month: 'Dec', score: 87, target: 90 }
]

export const activityTimeline = [
  { id: 1, time: '2 min ago', event: 'New pothole reported', location: 'MG Road, Sector 5', severity: 'high', icon: 'AlertCircle' },
  { id: 2, time: '8 min ago', event: 'Repair crew dispatched', location: 'Brigade Road', severity: 'info', icon: 'Truck' },
  { id: 3, time: '15 min ago', event: 'Road restored to normal', location: 'Whitefield Main Rd', severity: 'success', icon: 'CheckCircle' },
  { id: 4, time: '23 min ago', event: 'Traffic rerouted', location: 'Silk Board Junction', severity: 'warning', icon: 'Navigation' },
  { id: 5, time: '31 min ago', event: 'Inspection completed', location: 'Outer Ring Road', severity: 'info', icon: 'ClipboardCheck' },
  { id: 6, time: '45 min ago', event: 'Budget approved for repair', location: 'Koramangala 4th Block', severity: 'success', icon: 'DollarSign' },
  { id: 7, time: '1 hr ago', event: 'Hazard zone marked', location: 'Electronic City', severity: 'high', icon: 'MapPin' },
  { id: 8, time: '1.5 hr ago', event: 'Quality check passed', location: 'Indiranagar 100ft Rd', severity: 'success', icon: 'BadgeCheck' }
]

export const liveAlerts = [
  { id: 1, type: 'critical', message: 'Severe pothole on NH-44 causing accidents', time: 'Just now', priority: 1 },
  { id: 2, type: 'warning', message: 'Heavy rain warning - road surface monitoring active', time: '5 min ago', priority: 2 },
  { id: 3, type: 'info', message: 'Repair completion: JP Nagar 6th Phase road restored', time: '12 min ago', priority: 3 },
  { id: 4, type: 'warning', message: 'Traffic congestion detected near Marathahalli bridge', time: '18 min ago', priority: 2 },
  { id: 5, type: 'info', message: 'Scheduled maintenance: Bannerghatta Road, 10 PM - 5 AM', time: '30 min ago', priority: 3 }
]

// ===== MAP DATA =====
export const mapIncidents = [
  { id: 1, linkedReportId: 'REP-2026-001', lat: 12.9716, lng: 77.5946, type: 'pothole', severity: 'critical', title: 'Deep Pothole - MG Road', area: 'MG Road, Near Metro Pillar 124', reportedAt: '2025-01-15 09:30', status: 'active', description: 'Large pothole causing vehicle damage. Depth: ~8 inches.', reporter: 'Citizen Report', repairTeam: 'Team Alpha', eta: '2 hours' },
  { id: 2, linkedReportId: 'REP-2026-002', lat: 12.9352, lng: 77.6245, type: 'surface_damage', severity: 'high', title: 'Road Surface Cracking - Koramangala', area: 'Koramangala 4th Block, 8th Main', reportedAt: '2025-01-15 08:15', status: 'repair_in_progress', description: 'Multiple cracks spanning 50m stretch.', reporter: 'AI Detection', repairTeam: 'Team Beta', eta: '4 hours' },
  { id: 3, linkedReportId: 'REP-2026-003', lat: 12.9857, lng: 77.5478, type: 'waterlogging', severity: 'medium', title: 'Waterlogging - Rajajinagar', area: 'Rajajinagar 3rd Stage, 12th Cross', reportedAt: '2025-01-15 07:45', status: 'monitoring', description: 'Water accumulation after morning rain.', reporter: 'Sensor Network', repairTeam: 'Team Gamma', eta: '1 hour' },
  { id: 4, linkedReportId: 'REP-2026-005', lat: 12.9279, lng: 77.6271, type: 'pothole', severity: 'high', title: 'Multiple Potholes - HSR Layout', area: 'HSR Layout Sector 3, 27th Main', reportedAt: '2025-01-14 16:20', status: 'active', description: 'Cluster of 5 potholes on main road.', reporter: 'Citizen Report', repairTeam: 'Team Delta', eta: '3 hours' },
  { id: 5, lat: 12.9698, lng: 77.7500, type: 'surface_damage', severity: 'critical', title: 'Road Collapse Risk - Whitefield', area: 'Whitefield Main Rd', reportedAt: '2025-01-15 06:00', status: 'active', description: 'Underground pipe leak causing road subsidence.', reporter: 'Infrastructure Alert', repairTeam: 'Team Alpha', eta: '6 hours' },
  { id: 6, lat: 12.9344, lng: 77.6101, type: 'traffic_hazard', severity: 'low', title: 'Speed Breaker Damage - BTM Layout', area: 'BTM Layout', reportedAt: '2025-01-14 14:30', status: 'scheduled', description: 'Broken speed breaker needs replacement.', reporter: 'Patrol Unit', repairTeam: 'Team Epsilon', eta: '1 day' },
  { id: 7, lat: 12.9082, lng: 77.6476, type: 'pothole', severity: 'medium', title: 'Pothole - Bannerghatta Road', area: 'Bannerghatta Road', reportedAt: '2025-01-15 10:00', status: 'repair_in_progress', description: 'Medium pothole near bus stop.', reporter: 'AI Detection', repairTeam: 'Team Beta', eta: '1.5 hours' },
  { id: 8, linkedReportId: 'REP-2026-004', lat: 12.9563, lng: 77.7015, type: 'waterlogging', severity: 'high', title: 'Severe Flooding - Marathahalli', area: 'Marathahalli Bridge Underpass', reportedAt: '2025-01-15 07:00', status: 'active', description: 'Major water accumulation blocking traffic.', reporter: 'Sensor Network', repairTeam: 'Team Gamma', eta: '3 hours' }
]

export const trafficDensity = [
  { area: 'MG Road', density: 92, trend: 'increasing' },
  { area: 'Silk Board', density: 98, trend: 'critical' },
  { area: 'Whitefield', density: 75, trend: 'stable' },
  { area: 'Koramangala', density: 82, trend: 'increasing' },
  { area: 'Indiranagar', density: 68, trend: 'decreasing' },
  { area: 'Electronic City', density: 71, trend: 'stable' }
]

// ===== BUDGET DATA =====
export const budgetOverview = {
  totalAllocated: 245000000,
  utilized: 178500000,
  remaining: 66500000,
  transparencyScore: 94,
  activeContractors: 18
}

export const contractors = [
  { id: 1, name: 'RoadTech Solutions', area: 'Downtown Sector A', allocated: 25000000, used: 21500000, completion: 86, accountability: 4.8, status: 'active' },
  { id: 2, name: 'CityBuild Infrastructure', area: 'North Zone', allocated: 32000000, used: 28800000, completion: 90, accountability: 4.6, status: 'active' },
  { id: 3, name: 'SafeRoad Pvt Ltd', area: 'South Zone', allocated: 18000000, used: 15300000, completion: 85, accountability: 4.5, status: 'active' },
  { id: 4, name: 'Metro Highways Corp', area: 'East Zone', allocated: 28000000, used: 14000000, completion: 50, accountability: 3.2, status: 'delayed' },
  { id: 5, name: 'GreenPath Constructions', area: 'West Zone', allocated: 22000000, used: 20900000, completion: 95, accountability: 4.9, status: 'completed' },
  { id: 6, name: 'UrbanFix Engineers', area: 'Ring Road Sector', allocated: 35000000, used: 26250000, completion: 75, accountability: 4.1, status: 'active' },
  { id: 7, name: 'QuickRepair Associates', area: 'Highway NH-44', allocated: 40000000, used: 28000000, completion: 70, accountability: 3.8, status: 'active' },
  { id: 8, name: 'PrimeBuild Ltd', area: 'Central District', allocated: 45000000, used: 23750000, completion: 53, accountability: 3.5, status: 'delayed' }
]

export const districtSpending = [
  { district: 'Downtown', allocated: 55, spent: 42 },
  { district: 'North', allocated: 38, spent: 34 },
  { district: 'South', allocated: 30, spent: 25 },
  { district: 'East', allocated: 42, spent: 22 },
  { district: 'West', allocated: 35, spent: 33 },
  { district: 'Central', allocated: 45, spent: 23 }
]

export const fundAllocation = [
  { name: 'Pothole Repair', value: 35, color: '#3B82F6' },
  { name: 'Road Resurfacing', value: 25, color: '#10B981' },
  { name: 'Infrastructure', value: 20, color: '#FF7A1A' },
  { name: 'Safety Equipment', value: 12, color: '#8B5CF6' },
  { name: 'Monitoring Tech', value: 8, color: '#FBBF24' }
]

export const monthlyBudgetTrend = [
  { month: 'Jan', sanctioned: 22, spent: 18 },
  { month: 'Feb', sanctioned: 20, spent: 17 },
  { month: 'Mar', sanctioned: 25, spent: 21 },
  { month: 'Apr', sanctioned: 18, spent: 15 },
  { month: 'May', sanctioned: 23, spent: 19 },
  { month: 'Jun', sanctioned: 21, spent: 18 },
  { month: 'Jul', sanctioned: 19, spent: 16 },
  { month: 'Aug', sanctioned: 24, spent: 20 },
  { month: 'Sep', sanctioned: 22, spent: 19 },
  { month: 'Oct', sanctioned: 26, spent: 22 },
  { month: 'Nov', sanctioned: 20, spent: 18 },
  { month: 'Dec', sanctioned: 15, spent: 13 }
]

// ===== ROADWATCH AI DATA =====
export const aiCategories = [
  { id: 'defect', name: 'Defect Detector', description: 'Analyze road defects, cracks, and pothole reports.', active: true },
  { id: 'traffic', name: 'Traffic Intelligence', description: 'Real-time congestion and density analysis.', active: false },
  { id: 'budget', name: 'Budget Audit', description: 'Cross-reference repair status with allocated funds.', active: false },
  { id: 'query', name: 'General Civic Help', description: 'Ask questions about safety norms and policies.', active: false }
]

export const initialAiMessages = [
  { id: 1, sender: 'ai', text: 'Welcome to RoadWatch AI Core. I am your intelligent assistant. You can ask me questions about road safety metrics, report road defects directly by description or image, or query active maintenance budgets. How can I assist you today?', time: '17:10' }
]

export const aiSuggestions = [
  "Report a severe pothole on MG Road Main St.",
  "Check safety score for Indiranagar Ward.",
  "Which contractor is assigned to HSR Layout repairs?",
  "Analyze road accident prediction trends."
]

export const predictedHighRiskRoads = [
  { id: 1, road: 'MG Road Junction', riskScore: 92, status: 'critical', trend: 'increasing', reason: 'High congestion + pothole clusters' },
  { id: 2, road: 'Outer Ring Road (Marathahalli)', riskScore: 85, status: 'high', trend: 'increasing', reason: 'Heavy logistics vehicles + surface wear' },
  { id: 3, road: 'Silk Board flyover ramp', riskScore: 78, status: 'high', trend: 'stable', reason: 'Waterlogging risk + poor lane markings' },
  { id: 4, road: 'Whitefield Main Rd', riskScore: 64, status: 'medium', trend: 'decreasing', reason: 'Recent resurfacing underway' },
  { id: 5, road: 'Bannerghatta Rd (Near IIM)', riskScore: 52, status: 'medium', trend: 'stable', reason: 'Moderate road cracks' }
]

export const realTimeAnomalies = [
  { id: 1, camera: 'CAM-MG-04', anomaly: 'Deep pothole impact detected', time: 'Just now', severity: 'critical' },
  { id: 2, camera: 'CAM-ORR-12', anomaly: 'Sudden vehicle swerve pattern (hazard)', time: '2 min ago', severity: 'high' },
  { id: 3, camera: 'CAM-KOR-08', anomaly: 'Waterlogging accumulation (>2 inches)', time: '5 min ago', severity: 'medium' },
  { id: 4, camera: 'CAM-BTM-02', anomaly: 'Speeding event in school zone', time: '8 min ago', severity: 'warning' },
  { id: 5, camera: 'CAM-WFD-09', anomaly: 'Debris detected on left lane', time: '12 min ago', severity: 'medium' }
]

// ===== MY REPORTS DATA =====
export const citizenReports = [
  {
    id: 'REP-2026-001',
    linkedIncidentId: 1,
    area: 'MG Road, Near Metro Pillar 124',
    issueType: 'Pothole Cluster',
    severity: 'critical',
    dateSubmitted: '2026-05-10',
    contractor: 'RoadTech Solutions',
    status: 'repair_in_progress',
    estimatedResolution: '2026-05-31',
    description: 'A dangerous cluster of three deep potholes in the middle of the active transit lane. Multiple bikes have swerved dangerously to avoid them.',
    timeline: [
      { stage: 'Report Submitted', date: '2026-05-10 09:30 AM', desc: 'Report submitted by citizen with image verification.', completed: true },
      { stage: 'AI Classification', date: '2026-05-10 09:32 AM', desc: 'AI verified defect type and rated severity as CRITICAL.', completed: true },
      { stage: 'Civic Inspection', date: '2026-05-12 02:15 PM', desc: 'Site inspection completed by Inspector R. Sharma.', completed: true },
      { stage: 'Contractor Assigned', date: '2026-05-14 10:00 AM', desc: 'Assigned to RoadTech Solutions. Budget allocation approved.', completed: true },
      { stage: 'Repair Crew Dispatched', date: '2026-05-28 08:00 AM', desc: 'Material and crew dispatched to location.', completed: true },
      { stage: 'Repair in Progress', date: '2026-05-29 09:00 AM', desc: 'Asphalt resurfacing underway.', completed: true },
      { stage: 'Quality Check & Resolve', date: 'Pending', desc: 'Post-repair inspector sign-off and AI camera validation.', completed: false }
    ]
  },
  {
    id: 'REP-2026-002',
    linkedIncidentId: 2,
    area: 'Koramangala 4th Block, 8th Main',
    issueType: 'Surface Damage',
    severity: 'medium',
    dateSubmitted: '2026-05-12',
    contractor: 'GreenPath Constructions',
    status: 'completed',
    estimatedResolution: '2026-05-25',
    description: 'Severe structural alligator cracking along a 20m stretch of road, causing vibrations and minor alignment issues.',
    timeline: [
      { stage: 'Report Submitted', date: '2026-05-12 11:00 AM', desc: 'Report submitted by citizen.', completed: true },
      { stage: 'AI Classification', date: '2026-05-12 11:05 AM', desc: 'AI verified defect type and rated severity as MEDIUM.', completed: true },
      { stage: 'Civic Inspection', date: '2026-05-13 10:30 AM', desc: 'Inspection verified and structural repair authorized.', completed: true },
      { stage: 'Contractor Assigned', date: '2026-05-15 09:00 AM', desc: 'Assigned to GreenPath Constructions.', completed: true },
      { stage: 'Repair in Progress', date: '2026-05-20 08:30 AM', desc: 'Surface scraping and resurfacing completed.', completed: true },
      { stage: 'Quality Check & Resolve', date: '2026-05-24 04:00 PM', desc: 'Quality audit passed. Issue marked RESOLVED.', completed: true }
    ]
  },
  {
    id: 'REP-2026-003',
    linkedIncidentId: 3,
    area: 'Rajajinagar 3rd Stage, 12th Cross',
    issueType: 'Waterlogging',
    severity: 'high',
    dateSubmitted: '2026-05-18',
    contractor: 'SafeRoad Pvt Ltd',
    status: 'active',
    estimatedResolution: '2026-06-05',
    description: 'Broken drainage inlet causing extensive water accumulation after even mild rain. Completely covers the sidewalk.',
    timeline: [
      { stage: 'Report Submitted', date: '2026-05-18 04:22 PM', desc: 'Report submitted by sensor network.', completed: true },
      { stage: 'AI Classification', date: '2026-05-18 04:25 PM', desc: 'Classified as Drainage/Waterlogging. Rated severity as HIGH.', completed: true },
      { stage: 'Civic Inspection', date: '2026-05-21 11:00 AM', desc: 'Physical inspection confirms blocked main drain pipe.', completed: true },
      { stage: 'Contractor Assigned', date: 'Pending', desc: 'Bidding/Assignment phase underway.', completed: false },
      { stage: 'Repair in Progress', date: 'Pending', desc: 'Excavation of drainage channel.', completed: false },
      { stage: 'Quality Check & Resolve', date: 'Pending', desc: 'Drain test and closure.', completed: false }
    ]
  },
  {
    id: 'REP-2026-004',
    linkedIncidentId: 8,
    area: 'Marathahalli Bridge Underpass',
    issueType: 'Traffic Hazard',
    severity: 'critical',
    dateSubmitted: '2026-05-22',
    contractor: 'Metro Highways Corp',
    status: 'delayed',
    estimatedResolution: '2026-05-28',
    description: 'Exposed reinforcement steel rods from expansion joint of bridge underpass. Poses serious threat to vehicle tires.',
    timeline: [
      { stage: 'Report Submitted', date: '2026-05-22 08:12 AM', desc: 'Report submitted by patrol unit.', completed: true },
      { stage: 'AI Classification', date: '2026-05-22 08:15 AM', desc: 'AI verified hazard type and rated severity as CRITICAL.', completed: true },
      { stage: 'Civic Inspection', date: '2026-05-23 09:30 AM', desc: 'Urgent hazard warning issued to public.', completed: true },
      { stage: 'Contractor Assigned', date: '2026-05-24 11:00 AM', desc: 'Assigned to Metro Highways Corp.', completed: true },
      { stage: 'Repair in Progress', date: 'Delayed', desc: 'Delayed due to contractor resource constraints and traffic management approval.', completed: false },
      { stage: 'Quality Check & Resolve', date: 'Pending', desc: 'Joint reconstruction and inspection.', completed: false }
    ]
  },
  {
    id: 'REP-2026-005',
    linkedIncidentId: 4,
    area: 'HSR Layout Sector 3, 27th Main',
    issueType: 'Pothole Cluster',
    severity: 'high',
    dateSubmitted: '2026-05-25',
    contractor: 'RoadTech Solutions',
    status: 'active',
    estimatedResolution: '2026-06-03',
    description: 'Deep pothole near public library. Dangerous for pedestrians and senior citizens walking in the evening.',
    timeline: [
      { stage: 'Report Submitted', date: '2026-05-25 06:14 PM', desc: 'Report submitted by citizen.', completed: true },
      { stage: 'AI Classification', date: '2026-05-25 06:18 PM', desc: 'AI classification complete. Rated HIGH severity.', completed: true },
      { stage: 'Civic Inspection', date: 'Pending', desc: 'Queue for inspector review.', completed: false },
      { stage: 'Contractor Assigned', date: 'Pending', desc: 'Awaiting inspector review.', completed: false },
      { stage: 'Repair in Progress', date: 'Pending', desc: 'Pending assignment.', completed: false },
      { stage: 'Quality Check & Resolve', date: 'Pending', desc: 'Pending completion.', completed: false }
    ]
  }
]

export const contractorActivityLogs = [
  { id: 1, contractor: 'RoadTech Solutions', action: 'Dispatched repair crew', area: 'MG Road, Metro Pillar 124', time: '10 min ago', severity: 'info' },
  { id: 2, contractor: 'GreenPath Constructions', action: 'Completed physical paving', area: 'Koramangala 8th Main', time: '1 hr ago', severity: 'success' },
  { id: 3, contractor: 'SafeRoad Pvt Ltd', action: 'Scheduled drainage survey', area: 'Rajajinagar 12th Cross', time: '2 hrs ago', severity: 'info' },
  { id: 4, contractor: 'Metro Highways Corp', action: 'Requested extension', area: 'Marathahalli Underpass', time: '5 hrs ago', severity: 'warning' },
  { id: 5, contractor: 'GreenPath Constructions', action: 'Passed audit check', area: 'HSR Sector 1', time: '1 day ago', severity: 'success' }
]

export const monthlyReportTrends = [
  { month: 'Jan', submitted: 80, resolved: 70 },
  { month: 'Feb', submitted: 95, resolved: 82 },
  { month: 'Mar', submitted: 110, resolved: 90 },
  { month: 'Apr', submitted: 85, resolved: 88 },
  { month: 'May', submitted: 120, resolved: 95 },
  { month: 'Jun', submitted: 130, resolved: 115 }
]

export const reportAreaDistribution = [
  { name: 'Pothole', value: 45, color: '#3B82F6' },
  { name: 'Surface Crack', value: 25, color: '#10B981' },
  { name: 'Waterlogging', value: 20, color: '#FF7A1A' },
  { name: 'Signage/Other', value: 10, color: '#8B5CF6' }
]

// ===== ROADSOS EMERGENCY DATA =====
export const emergencyQuickActions = [
  { id: 'ambulance', label: 'Call Ambulance', description: 'Simulate immediate trauma dispatch', icon: 'PhoneCall', themeColor: '#EF4444', pulse: true, number: '108 (Simulated)' },
  { id: 'hospital', label: 'Find Nearby Hospital', description: 'Check simulated trauma care & bed capacity', icon: 'ShieldAlert', themeColor: '#3B82F6', pulse: false, number: 'Trauma Desk (Simulated)' },
  { id: 'police', label: 'Contact Police Hub', description: 'Simulate traffic safety command coordination', icon: 'Shield', themeColor: '#FF7A1A', pulse: false, number: '100 (Simulated)' },
  { id: 'alert', label: 'Emergency Alert Broadcast', description: 'Simulate corridor hazard broadcast', icon: 'Radio', themeColor: '#FBBF24', pulse: true, number: 'V2X Alert (Simulated)' }
]

export const emergencyFacilities = [
  {
    id: 1,
    name: 'Apollo Trauma & Emergency Center',
    type: 'Hospital',
    lat: 12.9602,
    lng: 77.6015,
    distance: 1.4,
    availability: '8 beds open',
    capacityStatus: 'stable',
    doctorOnDuty: 'Dr. Suresh Kumar (Chief Trauma Surgeon)',
    rating: 4.8,
    phone: '+91-80-26304000',
    eta: '6 mins',
    dispatchStatus: 'Ready',
    staffCount: 14,
    activeAmbulances: 4
  },
  {
    id: 2,
    name: 'St. John\'s Medical College Hospital',
    type: 'Hospital',
    lat: 12.9342,
    lng: 77.6205,
    distance: 2.8,
    availability: '1 bed open',
    capacityStatus: 'critical',
    doctorOnDuty: 'Dr. Meera Sen (Emergency Specialist)',
    rating: 4.5,
    phone: '+91-80-22065000',
    eta: '11 mins',
    dispatchStatus: 'Busy',
    staffCount: 22,
    activeAmbulances: 1
  },
  {
    id: 3,
    name: 'Narayana Multispeciality Hospital',
    type: 'Hospital',
    lat: 12.9782,
    lng: 77.5855,
    distance: 3.5,
    availability: '12 beds open',
    capacityStatus: 'stable',
    doctorOnDuty: 'Dr. John Miller (ICU Lead)',
    rating: 4.7,
    phone: '+91-80-22586000',
    eta: '14 mins',
    dispatchStatus: 'Ready',
    staffCount: 8,
    activeAmbulances: 3
  },
  {
    id: 4,
    name: 'MG Road Police Command Hub',
    type: 'Police Station',
    lat: 12.9746,
    lng: 77.6046,
    distance: 0.8,
    availability: '5 patrol units ready',
    capacityStatus: 'stable',
    officerOnDuty: 'Inspector V. Patil (Traffic Division)',
    rating: 4.2,
    phone: '+91-80-22942000',
    eta: '3 mins',
    dispatchStatus: 'Ready',
    staffCount: 12,
    activeAmbulances: 0
  },
  {
    id: 5,
    name: 'Koramangala Traffic Police Station',
    type: 'Police Station',
    lat: 12.9298,
    lng: 77.6254,
    distance: 2.1,
    availability: '2 patrol units ready',
    capacityStatus: 'warning',
    officerOnDuty: 'Sub-Inspector Anil Gowda',
    rating: 4.1,
    phone: '+91-80-22943000',
    eta: '8 mins',
    dispatchStatus: 'Ready',
    staffCount: 7,
    activeAmbulances: 0
  }
]

export const responseTimeAnalytics = [
  { area: 'Downtown', ambulance: 8.5, police: 5.2 },
  { area: 'North Zone', ambulance: 12.2, police: 8.4 },
  { area: 'South Zone', ambulance: 9.8, police: 6.1 },
  { area: 'East Zone', ambulance: 14.5, police: 10.2 },
  { area: 'West Zone', ambulance: 11.0, police: 7.5 }
]

