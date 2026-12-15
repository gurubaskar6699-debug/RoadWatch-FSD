import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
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
  normalizeId,
  idsMatch,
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
  syncBackendDispatchState,
} from '../src/context/roadWatchLogic.js'
import {
  resolveSelectedIncident,
  resolveActiveDispatch,
  resolveTriageForSelectedIncident,
  applyDispatchTransition,
  applyIncidentStatusFromDispatch,
} from '../src/hooks/emergencyState.js'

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

describe('Incident ID normalization, edge cases, and helper parity', () => {
  it('treats numeric and string incident IDs (1 vs "1") as equivalent without altering stored format', () => {
    assert.equal(normalizeId(1), '1')
    assert.equal(normalizeId(' 1 '), '1')
    assert.equal(idsMatch(1, '1'), true)

    let state = createBaseState({ activeSosIncidentId: '1' })

    // Escalate via string "1" resolves numeric seed incident 1 and linked REP-2026-001
    const esc = escalateIncidentToSosState(state, '1')
    state = esc.state
    assert.equal(esc.incident.id, 1)
    assert.equal(state.activeSosIncidentId, 1)
    assert.equal(state.incidents.find((i) => i.id === 1).status, 'escalated')
    assert.equal(state.reports.find((r) => r.id === 'REP-2026-001').status, 'escalated')

    // Triggering with string "1" while active dispatch exists on numeric 1 prevents duplicate
    const first = triggerSosDispatchState(state, {
      title: 'Call Ambulance',
      desc: 'Seed dispatch',
      incidentId: '1',
    })
    state = first.state
    assert.equal(first.duplicate, false)
    assert.equal(first.dispatch.incidentId, 1)
    assert.equal(first.dispatch.linkedReportId, 'REP-2026-001')

    const dupWithString = triggerSosDispatchState(state, {
      title: 'Contact Police Hub',
      desc: 'Duplicate across string/number',
      incidentId: '1',
    })
    assert.equal(dupWithString.duplicate, true)
    assert.equal(dupWithString.dispatch.id, first.dispatch.id)

    // Complete via string "1" closes numeric incident, dispatch, and linked report
    state = updateIncidentStatusState(state, '1', 'completed')
    assert.equal(state.incidents.find((i) => i.id === 1).status, 'completed')
    assert.equal(state.reports.find((r) => r.id === 'REP-2026-001').status, 'completed')
    assert.equal(state.sosDispatches[0].status, 'resolved')
    assert.equal(state.sosDispatches[0].currentStage, 'Resolved')
  })

  it('rejects missing, nullish, empty, and unrelated incident IDs without false matches', () => {
    assert.equal(idsMatch(null, null), false)
    assert.equal(idsMatch(undefined, null), false)
    assert.equal(idsMatch('', ''), false)
    assert.equal(idsMatch('', '1'), false)
    assert.equal(idsMatch('01', 1), false)
    assert.equal(idsMatch('10', 1), false)
    assert.equal(idsMatch('1abc', 1), false)

    let state = createBaseState({
      incidents: [
        ...structuredClone(mapIncidents),
        {
          id: 10,
          lat: 12.95,
          lng: 77.61,
          type: 'pothole',
          severity: 'medium',
          title: 'Separate Incident 10',
          status: 'active',
        },
      ],
    })

    // Missing ID escalation & status updates are safe no-ops
    const missingEsc = escalateIncidentToSosState(state, 'INC-DOES-NOT-EXIST')
    assert.equal(missingEsc.incident, null)
    assert.equal(missingEsc.state, state)

    const unchanged = updateIncidentStatusState(state, 'INC-DOES-NOT-EXIST', 'completed')
    assert.equal(unchanged, state)

    // Triggering with missing incident ID creates unlinked dispatch cleanly
    const unlinked = triggerSosDispatchState(state, {
      title: 'Emergency Alert Broadcast',
      desc: 'Missing incident fallback',
      incidentId: 'INC-DOES-NOT-EXIST',
    })
    state = unlinked.state
    assert.equal(unlinked.duplicate, false)
    assert.equal(unlinked.dispatch.incidentId, null)
    assert.equal(unlinked.dispatch.linkedReportId, null)

    // Updating incident 1 must not mutate unrelated incident 10 or dispatch on null incidentId
    state = updateIncidentStatusState(state, '1', 'completed')
    assert.equal(state.incidents.find((i) => i.id === 10).status, 'active')
    assert.equal(state.sosDispatches[0].status, 'active')
  })

  it('closes linked dispatches identically via report completion without overwriting already resolved dispatches', () => {
    let state = createBaseState()
    const created = createReportAndIncidentState(state, {
      area: 'Electronic City Phase 1',
      issueType: 'Road Accident',
      severity: 'critical',
      description: 'Linked closure parity check',
    })
    state = created.state
    const reportId = created.report.id
    const incidentId = created.report.linkedIncidentId

    const sos = triggerSosDispatchState(state, {
      title: 'Call Ambulance',
      desc: 'Dispatch awaiting report closure',
      incidentId,
    })
    state = sos.state

    // Advance report through remaining 4 stages (from AI Classification -> Quality Check & Resolve)
    for (let i = 0; i < 4; i += 1) {
      state = advanceReportStageState(state, reportId)
    }

    const report = state.reports.find((r) => r.id === reportId)
    const dispatch = state.sosDispatches.find((d) => d.id === sos.dispatch.id)
    assert.equal(report.status, 'completed')
    assert.equal(dispatch.status, 'resolved')
    assert.equal(dispatch.currentStage, 'Resolved')
    assert.equal(
      dispatch.stageHistory.every((s) => s.completed === true),
      true
    )
    assert.match(dispatch.stageHistory[1].note, new RegExp(`Closed via linked report ${reportId}`))

    // Subsequent status update on completed incident preserves existing resolved dispatch note
    state = updateIncidentStatusState(state, incidentId, 'completed')
    const afterRecomplete = state.sosDispatches.find((d) => d.id === sos.dispatch.id)
    assert.match(afterRecomplete.stageHistory[1].note, new RegExp(`Closed via linked report ${reportId}`))
  })

  it('advances SOS dispatch linked with string incidentId "1" to numeric incident 1 without affecting unrelated records', () => {
    const base = createBaseState()
    const unrelatedRes = triggerSosDispatchState(base, {
      title: 'Contact Police Hub',
      desc: 'Unrelated incident 2 dispatch',
      incidentId: 2,
    })
    let state = unrelatedRes.state
    const unrelatedDispatchId = unrelatedRes.dispatch.id

    const seededRes = triggerSosDispatchState(state, {
      title: 'Call Ambulance',
      desc: 'Seed incident 1 dispatch',
      incidentId: 1,
    })
    state = seededRes.state
    const targetDispatchId = seededRes.dispatch.id

    // Simulate string "1" stored on dispatch.incidentId while mapIncidents retains numeric 1
    state = {
      ...state,
      sosDispatches: state.sosDispatches.map((d) =>
        d.id === targetDispatchId ? { ...d, incidentId: '1' } : d
      ),
    }

    const adv = advanceSosStageState(state, targetDispatchId)
    state = adv.state

    assert.equal(adv.dispatch.currentStageIndex, 1)
    assert.equal(adv.dispatch.currentStage, 'Triage')

    const inc1 = state.incidents.find((i) => i.id === 1)
    const inc2 = state.incidents.find((i) => i.id === 2)
    const rep1 = state.reports.find((r) => r.id === 'REP-2026-001')
    const unrelatedDispatch = state.sosDispatches.find((d) => d.id === unrelatedDispatchId)

    assert.equal(typeof inc1.id, 'number')
    assert.equal(inc1.sosStage, 'Triage')
    assert.equal(inc1.sosDispatchId, targetDispatchId)
    assert.equal(rep1.sosStage, 'Triage')
    assert.equal(rep1.sosDispatchId, targetDispatchId)

    // Unrelated incident 2 and its dispatch must remain unchanged
    assert.equal(inc2.status, 'escalated')
    assert.equal(inc2.sosStage, 'SOS Triggered')
    assert.equal(unrelatedDispatch.currentStageIndex, 0)
    assert.equal(unrelatedDispatch.currentStage, 'SOS Triggered')
  })

  it('handles whitespace-padded activeSosIncidentId during resetDemoDataState while preserving genuine records', () => {
    let state = createBaseState()

    // Genuine user incident with numeric ID + genuine dispatch on seed incident 1
    const userInc = {
      id: 901,
      linkedReportId: null,
      lat: 12.9716,
      lng: 77.5946,
      type: 'road_accident',
      severity: 'critical',
      title: 'Genuine Standalone Incident 901',
      area: 'Genuine Corridor',
      status: 'escalated',
      demoGenerated: false,
    }
    state = {
      ...state,
      incidents: [userInc, ...state.incidents],
    }

    const genuineDispatch = triggerSosDispatchState(state, {
      title: 'Call Ambulance',
      desc: 'Genuine dispatch on seed incident 1',
      incidentId: 1,
    })
    state = genuineDispatch.state

    const sim = simulateEmergencyScenarioState(state)
    state = sim.state

    // Case A: whitespace-padded string matching seed incident " 1 " clears activeSosIncidentId on reset
    const resetSeedActive = resetDemoDataState(
      { ...state, activeSosIncidentId: ' 1 ' },
      { citizenReports, mapIncidents, activityTimeline, liveAlerts }
    )
    assert.equal(resetSeedActive.activeSosIncidentId, null)
    assert.equal(resetSeedActive.incidents.some((i) => i.id === 901), true)
    assert.equal(
      resetSeedActive.sosDispatches.some((d) => d.id === genuineDispatch.dispatch.id),
      true
    )
    assert.equal(resetSeedActive.sosDispatches.some((d) => d.demoGenerated === true), false)
    assert.equal(resetSeedActive.reports.some((r) => r.demoGenerated === true), false)

    // Case B: whitespace-padded string matching genuine user incident " 901 " preserves active selection
    const resetUserActive = resetDemoDataState(
      { ...state, activeSosIncidentId: ' 901 ' },
      { citizenReports, mapIncidents, activityTimeline, liveAlerts }
    )
    assert.equal(resetUserActive.activeSosIncidentId, ' 901 ')
    assert.equal(resetUserActive.incidents.some((i) => i.id === 901), true)
  })

  it('canonicalizes closure note using target.id when updateIncidentStatusState receives padded " 1 "', () => {
    let state = createBaseState()
    const sos = triggerSosDispatchState(state, {
      title: 'Call Ambulance',
      desc: 'Closure note test',
      incidentId: 1,
    })
    state = sos.state

    state = updateIncidentStatusState(state, ' 1 ', 'completed')

    const inc1 = state.incidents.find((i) => i.id === 1)
    const rep1 = state.reports.find((r) => r.id === 'REP-2026-001')
    const closedDispatch = state.sosDispatches.find((d) => d.id === sos.dispatch.id)

    assert.equal(inc1.id, 1)
    assert.equal(typeof inc1.id, 'number')
    assert.equal(inc1.status, 'completed')
    assert.equal(rep1.status, 'completed')
    assert.equal(closedDispatch.status, 'resolved')
    assert.equal(closedDispatch.incidentId, 1)
    assert.equal(closedDispatch.stageHistory[1].note, 'Closed via incident 1 completion.')
  })
})

describe('RoadSOS P0 workflow & triage contract alignment', () => {
  it('preserves provided backend incident ID without duplicates and syncs backend dispatch lifecycle & history', () => {
    let state = createBaseState()
    const created = createReportAndIncidentState(state, {
      area: 'Silk Board Junction, Bengaluru',
      issueType: 'Road Accident',
      severity: 'critical',
      description: 'Unified backend report test',
      lat: 12.9177,
      lng: 77.6238,
      incidentId: 'INC-2026-UNIFIED',
      backendIncidentId: 'INC-2026-UNIFIED',
      backendPriority: 'CRITICAL',
    })
    state = created.state
    assert.equal(created.report.linkedIncidentId, 'INC-2026-UNIFIED')
    assert.equal(created.report.backendIncidentId, 'INC-2026-UNIFIED')
    assert.equal(created.report.priority, 'CRITICAL')
    assert.equal(state.incidents.some((i) => i.id === 'INC-2026-UNIFIED'), true)

    state = syncBackendDispatchState(state, {
      incidentId: 'INC-2026-UNIFIED',
      dispatch: {
        id: 'SOS-2026-009',
        incident_id: 'INC-2026-UNIFIED',
        current_stage: 'Resolved',
        current_stage_index: 6,
        status: 'resolved',
        events: [
          { id: 1, stage: 'SOS Triggered', event_note: 'Initiated', timestamp: '2026-01-01T00:00:00Z' },
          { id: 2, stage: 'Resolved', event_note: 'Closed', timestamp: '2026-01-01T00:10:00Z' },
        ],
      },
    })

    const syncedInc = state.incidents.find((i) => i.id === 'INC-2026-UNIFIED')
    const syncedRep = state.reports.find((r) => r.id === created.report.id)
    assert.equal(syncedInc.sosDispatchId, 'SOS-2026-009')
    assert.equal(syncedInc.status, 'resolved')
    assert.equal(syncedRep.sosDispatchId, 'SOS-2026-009')
    assert.equal(syncedRep.sosStage, 'Resolved')
    assert.equal(syncedRep.status, 'completed')
    assert.equal(syncedRep.dispatchHistory.length, 2)
  })

  it('uses canonical triage hazard IDs in AccidentReportForm without mismatched fire_or_smoke key', () => {
    const formPath = fileURLToPath(
      new URL('../src/components/emergency/AccidentReportForm.jsx', import.meta.url)
    )
    const formSource = fs.readFileSync(formPath, 'utf8')
    const canonicalHazards = [
      'trapped_occupants',
      'fuel_leak',
      'fire_smoke',
      'downed_power_line',
      'chemical_spill',
      'poor_visibility',
      'heavy_traffic_exposure',
    ]
    for (const key of canonicalHazards) {
      assert.equal(formSource.includes(`id: '${key}'`), true, `Missing canonical hazard ${key}`)
    }
    assert.equal(formSource.includes("id: 'fire_or_smoke'"), false)
  })
})

describe('RoadSOS Phase 2.1 emergencyState regression guards', () => {
  it('handles Stage 2 transition cleanly even with null or stale entries in dispatch list', () => {
    const dispatches = [
      null,
      { id: 'SOS-2026-001', incident_id: 'INC-1', current_stage: 'SOS Triggered', current_stage_index: 0, status: 'active' },
      undefined,
    ]
    const stage2Payload = {
      id: 'SOS-2026-001',
      incident_id: 'INC-1',
      current_stage: 'Triage',
      current_stage_index: 1,
      status: 'active',
      events: [
        { id: 1, stage: 'SOS Triggered' },
        { id: 2, stage: 'Triage' },
      ],
    }

    const updatedDispatches = applyDispatchTransition(dispatches, stage2Payload)
    assert.equal(updatedDispatches.length, 1)
    assert.equal(updatedDispatches[0].current_stage, 'Triage')

    const updatedIncidents = applyIncidentStatusFromDispatch(
      [null, { id: 'INC-1', status: 'triaged' }],
      stage2Payload
    )
    assert.equal(updatedIncidents.length, 1)
    assert.equal(updatedIncidents[0].status, 'escalated')
  })

  it('handles missing or null selected dispatch safely without throwing TypeError', () => {
    assert.equal(resolveActiveDispatch(null, null), null)
    assert.equal(resolveActiveDispatch([null, undefined], { id: 'INC-MISSING' }), null)
    assert.deepEqual(
      applyDispatchTransition([{ id: 'SOS-1', incident_id: 'INC-1' }], null),
      [{ id: 'SOS-1', incident_id: 'INC-1' }]
    )
  })

  it('updates triage result immediately on incident switch and clears missing assessment', () => {
    const incSim = {
      id: 'INC-SIM',
      triage_assessment: { priority_level: 'CRITICAL', score: 83 },
    }
    const incReal = {
      id: 'INC-REAL',
      triage_assessment: { priority_level: 'HIGH', score: 52 },
    }
    const incUnassessed = {
      id: 'INC-NONE',
      triage_assessment: null,
    }
    const list = [incSim, incReal, incUnassessed]
    const cache = { 'INC-SIM': incSim.triage_assessment }

    const selSim = resolveSelectedIncident(list, 'INC-SIM')
    assert.equal(resolveTriageForSelectedIncident(selSim, cache).score, 83)

    // Switch immediately to INC-REAL -> must show 52, never stale 83
    const selReal = resolveSelectedIncident(list, 'INC-REAL')
    assert.equal(resolveTriageForSelectedIncident(selReal, cache).score, 52)

    // Switch to incident with missing triage -> must return null, never stale 83
    const selNone = resolveSelectedIncident(list, 'INC-NONE')
    assert.equal(resolveTriageForSelectedIncident(selNone, cache), null)
  })
})
