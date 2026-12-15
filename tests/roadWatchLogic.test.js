import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  citizenReports,
  mapIncidents,
  activityTimeline,
  liveAlerts,
} from '../src/data/mockData.js'
import {
  DISPATCH_STAGES,
  DASHBOARD_ACTIVITY_LIMIT,
  DASHBOARD_ALERT_LIMIT,
  generateSequentialId,
  getVisibleActivities,
  getVisibleAlerts,
  prependActivity,
  prependAlert,
  createReportAndIncidentState,
  advanceReportStageState,
  updateIncidentStatusState,
  escalateIncidentToSosState,
  triggerSosDispatchState,
  advanceSosStageState,
  simulateEmergencyScenarioState,
  resetDemoDataState,
} from '../src/context/roadWatchLogic.js'

function createBaseState(overrides = {}) {
  return {
    reports: structuredClone(citizenReports),
    incidents: structuredClone(mapIncidents),
    activities: structuredClone(activityTimeline),
    alerts: structuredClone(liveAlerts),
    sosDispatches: [],
    activeSosIncidentId: null,
    selectedSosFacilityId: 1,
    ...overrides,
  }
}

describe('SOS sequential ID generation', () => {
  it('increments sequentially from existing IDs without gaps', () => {
    const existing = [
      { id: 'SOS-2026-001' },
      { id: 'SOS-2026-002' },
      { id: 'SOS-2026-003' },
    ]
    assert.equal(generateSequentialId('SOS', existing, 2026), 'SOS-2026-004')
  })

  it('continues past max sequence number when intermediate IDs are missing (gaps)', () => {
    const missingMiddle = [{ id: 'SOS-2026-001' }, { id: 'SOS-2026-003' }]
    assert.equal(generateSequentialId('SOS', missingMiddle, 2026), 'SOS-2026-004')

    const onlyHigh = [{ id: 'SOS-2026-003' }]
    assert.equal(generateSequentialId('SOS', onlyHigh, 2026), 'SOS-2026-004')
  })

  it('starts at PREFIX-YYYY-001 for empty collections across prefixes', () => {
    assert.equal(generateSequentialId('SOS', [], 2026), 'SOS-2026-001')
    assert.equal(generateSequentialId('REP', [], 2026), 'REP-2026-001')
    assert.equal(generateSequentialId('INC', [], 2026), 'INC-2026-001')
  })

  it('avoids duplicates across repeated additions with deletions', () => {
    const records = [{ id: 'SOS-2026-003' }]
    const generated = new Set(records.map((r) => r.id))
    for (let i = 0; i < 20; i += 1) {
      const nextId = generateSequentialId('SOS', records, 2026)
      assert.equal(generated.has(nextId), false)
      generated.add(nextId)
      records.unshift({ id: nextId })
      if (i === 2) {
        records.pop()
      }
    }
    assert.equal(generated.size, 21)
  })
})

describe('Activity and Alert history retention vs. Dashboard limits', () => {
  it('retains complete history in state while Dashboard helpers slice to 12 and 8 newest records', () => {
    let state = createBaseState()
    const initialActivities = state.activities.length
    const initialAlerts = state.alerts.length

    for (let i = 1; i <= 15; i += 1) {
      const result = createReportAndIncidentState(state, {
        area: `Corridor Sector ${i}`,
        issueType: 'Road Accident',
        severity: 'critical',
        description: `User report ${i}`,
      })
      state = result.state
    }

    assert.equal(state.activities.length, initialActivities + 15)
    assert.equal(state.alerts.length, initialAlerts + 15)

    const visibleActivities = getVisibleActivities(state.activities)
    const visibleAlerts = getVisibleAlerts(state.alerts)

    assert.equal(visibleActivities.length, DASHBOARD_ACTIVITY_LIMIT)
    assert.equal(visibleAlerts.length, DASHBOARD_ALERT_LIMIT)
    assert.equal(visibleActivities[0].location, 'Corridor Sector 15')
    assert.match(visibleAlerts[0].message, /Corridor Sector 15/)
  })
})

describe('Seven-stage SOS progression & lifecycle guards', () => {
  it('advances across all 7 stages and blocks advancing past Resolved', () => {
    let state = createBaseState()
    const created = createReportAndIncidentState(state, {
      area: 'Outer Ring Road Bellandur',
      issueType: 'Road Accident',
      severity: 'critical',
      description: 'Multi-vehicle collision',
    })
    state = created.state
    const incidentId = created.report.linkedIncidentId

    const escalated = escalateIncidentToSosState(state, incidentId)
    state = escalated.state

    const dispatchRes = triggerSosDispatchState(state, {
      title: 'Call Ambulance',
      desc: 'Trauma response',
      actionType: 'ambulance',
      facilityId: 1,
      facilityName: 'Apollo Spectra Trauma Center',
      number: '108 (Simulated)',
      incidentId,
    })
    state = dispatchRes.state
    assert.equal(dispatchRes.duplicate, false)
    const dispatchId = dispatchRes.dispatch.id

    // Duplicate active dispatch prevention
    const dupRes = triggerSosDispatchState(state, {
      title: 'Contact Police Hub',
      desc: 'Duplicate check',
      actionType: 'police',
      incidentId,
    })
    assert.equal(dupRes.duplicate, true)
    assert.equal(dupRes.dispatch.id, dispatchId)
    assert.equal(state.sosDispatches.length, 1)

    for (let step = 1; step < DISPATCH_STAGES.length; step += 1) {
      const res = advanceSosStageState(state, dispatchId)
      state = res.state
      assert.equal(res.dispatch.currentStageIndex, step)
      assert.equal(res.dispatch.currentStage, DISPATCH_STAGES[step])
      assert.equal(res.dispatch.stageHistory[step].completed, true)
    }

    const finalDispatch = state.sosDispatches.find((d) => d.id === dispatchId)
    assert.equal(finalDispatch.status, 'resolved')
    assert.equal(finalDispatch.currentStage, 'Resolved')

    const linkedIncident = state.incidents.find((i) => i.id === incidentId)
    const linkedReport = state.reports.find((r) => r.id === created.report.id)
    assert.equal(linkedIncident.status, 'completed')
    assert.equal(linkedIncident.sosStage, 'Resolved')
    assert.equal(linkedReport.status, 'completed')
    assert.equal(linkedReport.sosStage, 'Resolved')
    assert.equal(linkedReport.timeline.every((s) => s.completed), true)

    // Resolved dispatch protection
    const activityCountBefore = state.activities.length
    const alertCountBefore = state.alerts.length
    const blocked = advanceSosStageState(state, dispatchId)
    assert.equal(blocked.dispatch.status, 'resolved')
    assert.equal(blocked.state.activities.length, activityCountBefore)
    assert.equal(blocked.state.alerts.length, alertCountBefore)
  })
})

describe('Report and incident synchronization', () => {
  it('synchronizes status & closure across report, incident, and linked SOS dispatch', () => {
    let state = createBaseState()
    const created = createReportAndIncidentState(state, {
      area: 'Hebbal Flyover',
      issueType: 'Road Accident',
      severity: 'critical',
      description: 'Lane blockage',
    })
    state = created.state
    const reportId = created.report.id
    const incidentId = created.report.linkedIncidentId

    // Advance report to Contractor Assigned -> incident should become repair_in_progress
    state = advanceReportStageState(state, reportId)
    state = advanceReportStageState(state, reportId)
    assert.equal(state.reports.find((r) => r.id === reportId).status, 'repair_in_progress')
    assert.equal(state.incidents.find((i) => i.id === incidentId).status, 'repair_in_progress')

    // Trigger SOS dispatch then resolve via incident status completion
    const sosRes = triggerSosDispatchState(state, {
      title: 'Call Ambulance',
      desc: 'Response unit',
      incidentId,
    })
    state = sosRes.state

    state = updateIncidentStatusState(state, incidentId, 'completed')
    assert.equal(state.incidents.find((i) => i.id === incidentId).status, 'completed')
    assert.equal(state.reports.find((r) => r.id === reportId).status, 'completed')
    assert.equal(state.reports.find((r) => r.id === reportId).timeline.every((s) => s.completed), true)
    assert.equal(state.sosDispatches[0].status, 'resolved')
    assert.equal(state.sosDispatches[0].currentStage, 'Resolved')
  })

  it('supports escalating standalone incidents without linked reports', () => {
    let state = createBaseState()
    const standalone = state.incidents.find((i) => i.id === 5 && !i.linkedReportId)
    assert.ok(standalone)

    const esc = escalateIncidentToSosState(state, standalone.id)
    state = esc.state
    const sosRes = triggerSosDispatchState(state, {
      title: 'Contact Police Hub',
      desc: 'Traffic control',
      incidentId: standalone.id,
    })
    state = sosRes.state

    assert.equal(sosRes.dispatch.incidentId, 5)
    assert.equal(sosRes.dispatch.linkedReportId, null)

    const adv = advanceSosStageState(state, sosRes.dispatch.id)
    state = adv.state
    assert.equal(state.incidents.find((i) => i.id === 5).sosStage, 'Triage')
  })
})

describe('Genuine preservation and demo-only reset', () => {
  it('removes marked demo & exact legacy demo records while preserving genuine data and full history', () => {
    let state = createBaseState()

    // Add 14 genuine activities (>12) & 10 genuine critical reports/alerts (>8)
    for (let i = 1; i <= 14; i += 1) {
      const res = createReportAndIncidentState(state, {
        area: `Genuine Route ${i}`,
        issueType: 'Road Accident',
        severity: i <= 10 ? 'critical' : 'low',
        description: `Genuine incident ${i}`,
      })
      state = res.state
    }

    // Genuine user dispatch on a user report + genuine dispatch on a seed incident
    const genuineIncId = state.reports[0].linkedIncidentId
    const userDispatch1 = triggerSosDispatchState(state, {
      title: 'Call Ambulance',
      desc: 'Genuine dispatch on user incident',
      incidentId: genuineIncId,
    })
    state = userDispatch1.state

    const userDispatch2 = triggerSosDispatchState(state, {
      title: 'Contact Police Hub',
      desc: 'Genuine dispatch on seed incident 1',
      incidentId: 1,
    })
    state = userDispatch2.state

    // Genuine unmarked records that mention Silk Board or SOS must NOT be deleted by broad matching
    state = {
      ...state,
      activities: prependActivity(state.activities, {
        event: 'Genuine patrol near SOS-2026-999 marker',
        location: 'Silk Board Service Lane (Citizen Update)',
        severity: 'info',
        icon: 'Truck',
      }),
      alerts: prependAlert(state.alerts, {
        type: 'warning',
        message: 'Genuine citizen warning near Silk Board flyover',
        priority: 2,
      }),
    }

    // Inject legacy unmarked demo records + run an active full demo simulation
    state = {
      ...state,
      activities: prependActivity(
        prependActivity(state.activities, {
          event: 'Demo Simulation Started (SOS-2026-001)',
          location: 'Silk Board Flyover Ramp (Simulated Demo Zone)',
          severity: 'high',
          icon: 'AlertCircle',
        }),
        {
          event: 'SOS-2026-002 → Resolved',
          location: 'Silk Board Flyover Ramp (Simulated Demo Zone)',
          severity: 'success',
          icon: 'CheckCircle',
        }
      ),
      alerts: prependAlert(state.alerts, {
        type: 'info',
        message: 'SOS Resolved (SOS-2026-001): Simulated Collision & Road Blockage - Silk Board closed.',
        priority: 3,
      }),
    }

    const sim = simulateEmergencyScenarioState(state)
    state = sim.state
    for (let s = 1; s < DISPATCH_STAGES.length; s += 1) {
      state = advanceSosStageState(state, sim.dispatch.id).state
    }

    const reset = resetDemoDataState(state, {
      citizenReports,
      mapIncidents,
      activityTimeline,
      liveAlerts,
    })

    // 1. All 5 baseline reports + 14 genuine reports preserved; simReport removed
    for (const id of ['REP-2026-001', 'REP-2026-002', 'REP-2026-003', 'REP-2026-004', 'REP-2026-005']) {
      assert.ok(reset.reports.some((r) => r.id === id))
    }
    assert.equal(reset.reports.some((r) => r.demoGenerated === true), false)
    assert.equal(reset.reports.filter((r) => r.area.startsWith('Genuine Route')).length, 14)

    // 2. Both genuine dispatches preserved; simulated dispatch removed
    assert.equal(reset.sosDispatches.length, 2)
    assert.ok(reset.sosDispatches.some((d) => d.id === userDispatch1.dispatch.id))
    assert.ok(reset.sosDispatches.some((d) => d.id === userDispatch2.dispatch.id))
    assert.equal(reset.sosDispatches.some((d) => d.demoGenerated === true), false)

    // 3. Exact legacy demo signatures & marked demo activities/alerts removed
    assert.equal(
      reset.activities.some((a) => a.location === 'Silk Board Flyover Ramp (Simulated Demo Zone)'),
      false
    )
    assert.equal(
      reset.alerts.some((a) => /SOS-2026-001.*Simulated Collision/.test(a.message)),
      false
    )
    assert.equal(reset.activities.some((a) => a.demoGenerated === true), false)
    assert.equal(reset.alerts.some((a) => a.demoGenerated === true), false)

    // 4. Genuine unmarked records mentioning Silk Board / SOS survive without truncation
    assert.ok(reset.activities.some((a) => a.event === 'Genuine patrol near SOS-2026-999 marker'))
    assert.ok(reset.alerts.some((a) => a.message === 'Genuine citizen warning near Silk Board flyover'))
    assert.ok(reset.activities.length > 12)
    assert.ok(reset.alerts.length > 8)
  })
})
