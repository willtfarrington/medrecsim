// SPDX-License-Identifier: MIT
/**
 * The debrief data (EP-12c): the event log derived from the action log, the
 * (earliest-knowable, accessed, logged) triple per discrepancy under the owner's "within reach"
 * rule (D-PED-003), and the joins against the reference layer. All on the placeholder exemplar and in-memory
 * variants of it; no content file is touched.
 */
import { describe, expect, it } from 'vitest';
import type { LearnerAction } from '../core/actions.ts';
import { buildEvidenceIndex } from '../core/evidence-index.ts';
import { stableStringify } from '../core/serialize.ts';
import { restoreSession, type Session } from '../session.ts';
import {
  ALPHA,
  BETA,
  TABLET,
  actionLine,
  ask,
  atT0Plus,
  discrepancyOf,
  escalate,
  found,
  historyLine,
  logEntry,
  open,
  signWithStatuses,
  subscoresOf,
  variantCase,
} from '../test-support/scoring.ts';
import { APP_VERSION, must, newSession, run } from '../test-support/session.ts';
import type { CompiledCase } from '../case-loader.ts';
import { knowableAtOf } from './knowable.ts';
import type { DebriefData, DebriefEvent, WorkspaceEditedEvent } from './types.ts';

function debriefOf(session: Session): DebriefData {
  const d = session.getDebrief();
  if (!d.available) throw new Error(`debrief not available: ${d.reason}`);
  return d.debrief;
}

const BETA_ENTRY: LearnerAction = {
  type: 'discrepancy/set',
  entry: {
    entryId: 'dl-beta',
    medKey: BETA,
    classification: { type: 'omission', mechanism: 'data-fragmentation' },
    claimIds: ['clm-artifact-beta', 'clm-interview-beta'],
    resolution: { kind: 'resolved-with-rationale', rationaleKey: 'rat-verified-two-sources' },
  },
};

/** A worked path over every event kind the exemplar can produce without a closed channel. */
const WORKED: readonly LearnerAction[] = [
  open('src-interview'), // 0 → T0+0
  ask('q-open'), // 1 → +5
  ask('q-stopped'), // 2 → +8
  open('src-ehr-list'), // 3 → +9
  escalate('esc-pharmacy'), // 4 at +9, answers at +29
  escalate('esc-pcp-office'), // 5 at +9, answers at +54
  { type: 'await-escalation', channelId: 'esc-pharmacy' }, // 6 → +29
  { type: 'await-escalation', channelId: 'esc-pcp-office' }, // 7 → +54, crosses +45
  open('src-pharmacy'), // 8 → +59
  open('src-artifacts'), // 9 → +59
  { type: 'examine-artifact', artifactId: 'art-bottle-beta' }, // 10 → +61
  historyLine(ALPHA, 'self-discontinued', 'verified', ['clm-ehr-alpha', 'clm-interview-alpha']),
  historyLine(ALPHA, 'self-discontinued', 'probable', ['clm-ehr-alpha', 'clm-interview-alpha']),
  { type: 'history/seed-from-source', sourceId: 'src-interview' }, // 13: beta, tablet
  { type: 'history/remove', medKey: BETA }, // 14
  logEntry('dl-alpha', ALPHA, { type: 'commission', mechanism: 'stale-record-propagation' }, [
    'clm-ehr-alpha',
    'clm-interview-alpha',
  ]), // 15
  { type: 'request-hint', hintId: 'hint-beta', tier: 'nudge' }, // 16
  BETA_ENTRY, // 17
  actionLine(ALPHA, 'hold', 'rat-patient-stopped'),
  actionLine(BETA, 'continue', 'rat-verified-two-sources'),
  actionLine(TABLET, 'unable-to-verify', 'rat-unable-to-verify'), // 20
];

function workedSession(c: CompiledCase = variantCase()): Session {
  const s = newSession(c);
  run(s, ...WORKED);
  must(s.sign()); // 21
  return s;
}

const seqKinds = (events: readonly DebriefEvent[]) => events.map((e) => `${e.seq}:${e.kind}`);

describe('the event log (clinical-model §4 debrief data contract)', () => {
  const d = debriefOf(workedSession());

  it('derives one event per change, in log order, with triggers between a wait and an access', () => {
    expect(seqKinds(d.events)).toEqual([
      '0:source-opened',
      '1:question-asked',
      '2:question-asked',
      '3:source-opened',
      '4:escalation-initiated',
      '5:escalation-initiated',
      '6:escalation-awaited',
      '6:escalation-response',
      '7:escalation-awaited',
      '7:source-available',
      '7:escalation-response',
      '8:source-opened',
      '9:source-opened',
      '10:artifact-examined',
      '11:workspace-edited',
      '12:workspace-edited',
      '13:workspace-edited',
      '13:workspace-edited',
      '14:workspace-edited',
      '15:workspace-edited',
      '16:hint-shown',
      '17:workspace-edited',
      '18:workspace-edited',
      '19:workspace-edited',
      '20:workspace-edited',
      '21:signed',
    ]);
  });

  it('never lets minutes or log positions go backwards', () => {
    for (let i = 1; i < d.events.length; i++) {
      const [a, b] = [d.events[i - 1], d.events[i]] as [DebriefEvent, DebriefEvent];
      expect(b.atMinutes).toBeGreaterThanOrEqual(a.atMinutes);
      expect(b.seq).toBeGreaterThanOrEqual(a.seq);
    }
  });

  it('records what each access revealed, the dialogue channel and the cost', () => {
    const asked = d.events.filter((e) => e.kind === 'question-asked');
    expect(asked[1]).toMatchObject({
      seq: 2,
      atMinutes: 8,
      nodeId: 'q-stopped',
      interlocutor: 'patient',
      viaInterpreter: 'none',
      reliability: 'reliable',
      costMinutes: 3,
      revealed: {
        claimIds: ['clm-interview-alpha', 'clm-interview-unresolved'],
        allergyClaimIds: ['alg-interview-class'],
      },
    });
    expect(d.events.find((e) => e.seq === 3)).toMatchObject({
      kind: 'source-opened',
      sourceType: 'imported-ehr-list',
      atMinutes: 9,
      costMinutes: 1,
      revealed: { claimIds: ['clm-ehr-alpha'], allergyClaimIds: ['alg-ehr-nka'] },
    });
    // The bottle's label claim was already visible from the open bag: nothing new.
    expect(d.events.find((e) => e.kind === 'artifact-examined')).toMatchObject({
      atMinutes: 61,
      costMinutes: 2,
      revealed: { claimIds: [], allergyClaimIds: [] },
    });
  });

  it('records escalations as initiated, awaited and received, with the latency', () => {
    expect(d.events.filter((e) => e.seq === 4 || e.seq === 6)).toEqual([
      {
        kind: 'escalation-initiated',
        seq: 4,
        atMinutes: 9,
        channelId: 'esc-pharmacy',
        channel: 'community-pharmacy',
        attempt: 1,
        outcome: 'awaiting-response',
        latencyMinutes: 20,
        respondsAtMinutes: 29,
        retryAfterMinutes: null,
        nextOpensAtMinutes: null,
      },
      {
        kind: 'escalation-awaited',
        seq: 6,
        atMinutes: 9,
        channelId: 'esc-pharmacy',
        attempt: 1,
        waitedMinutes: 20,
      },
      {
        kind: 'escalation-response',
        seq: 6,
        atMinutes: 29,
        firedAtMinutes: 29,
        channelId: 'esc-pharmacy',
        attempt: 1,
        revealed: { claimIds: [], allergyClaimIds: [] },
      },
    ]);
  });

  it('places a crossed trigger at its authored instant and keeps the minute the clock crossed it', () => {
    expect(d.events.find((e) => e.kind === 'source-available')).toEqual({
      kind: 'source-available',
      seq: 7,
      atMinutes: 45,
      firedAtMinutes: 54,
      sourceId: 'src-pharmacy',
    });
  });

  it('records each workspace line before and after: added, changed, seeded and removed', () => {
    const edits = d.events.filter((e): e is WorkspaceEditedEvent => e.kind === 'workspace-edited');
    const history = edits.filter((e) => e.artifact === 'working-history');
    expect(history.map((e) => [e.seq, e.change, e.medKey])).toEqual([
      [11, 'added', ALPHA],
      [12, 'changed', ALPHA],
      [13, 'added', BETA],
      [13, 'added', TABLET],
      [14, 'removed', BETA],
    ]);
    const changed = found(history[1], 'changed line');
    expect(changed.before).toMatchObject({ confidence: 'verified' });
    expect(changed.after).toMatchObject({ confidence: 'probable' });
    expect(history[4]).toMatchObject({ before: { medKey: BETA }, after: null });
    expect(edits.find((e) => e.artifact === 'discrepancy-log')).toMatchObject({
      seq: 15,
      change: 'added',
      entryId: 'dl-alpha',
      before: null,
    });
  });

  it('records hints with their target and the signature with the frozen artifacts', () => {
    expect(d.events.find((e) => e.kind === 'hint-shown')).toEqual({
      kind: 'hint-shown',
      seq: 16,
      atMinutes: 61,
      hintId: 'hint-beta',
      tier: 'nudge',
      targetDiscrepancyId: 'disc-beta-omission',
    });
    expect(d.signature.atMinutes).toBe(61);
    expect(d.signature.seq).toBe(21);
    expect(d.signature.artifacts.actionList.map((l) => l.medKey)).toEqual([ALPHA, BETA, TABLET]);
  });

  it('leaves a response still pending at signature unreceived', () => {
    const s = newSession();
    run(s, escalate('esc-senior'));
    signWithStatuses(s);
    const events = debriefOf(s).events;
    expect(events.map((e) => e.kind)).toEqual(['escalation-initiated', 'signed']);
    expect(events[0]).toMatchObject({ outcome: 'awaiting-response', respondsAtMinutes: 10 });
  });
});

describe('the overlay spine: (earliest-knowable, accessed, logged) per discrepancy', () => {
  it('times both exemplar discrepancies on the worked path', () => {
    const d = debriefOf(workedSession());
    const [alpha, beta] = d.discrepancies;
    expect(alpha).toMatchObject({
      discrepancyId: 'disc-alpha-commission',
      medKey: ALPHA,
      entryId: 'dl-alpha',
      earliestKnowable: { atMinutes: 0, pathIndex: 0 },
      accessed: { atMinutes: 9, pathIndex: 0 },
      logged: { atMinutes: 61, seq: 15 },
    });
    // The escalation-dependent path: the prescriber office answers at the earliest at T0+45.
    expect(alpha?.paths[1]).toMatchObject({
      knowableAtMinutes: 45,
      completedAtMinutes: 54,
      units: [
        { ref: 'claim:clm-ehr-alpha', knowableAtMinutes: 0, accessedAtMinutes: 9 },
        { ref: 'escalation-channel:esc-pcp-office', knowableAtMinutes: 45, accessedAtMinutes: 54 },
      ],
    });
    expect(beta).toMatchObject({
      earliestKnowable: { atMinutes: 0, pathIndex: 0 },
      accessed: { atMinutes: 5, pathIndex: 1 },
      logged: { atMinutes: 61, seq: 17 },
    });
  });

  it('carries the reveal card and the involved claims with their dual timestamps', () => {
    const alpha = found(debriefOf(workedSession()).discrepancies[0], 'alpha');
    expect(alpha).toMatchObject({
      type: 'commission',
      mechanism: 'stale-record-propagation',
      urgency: 'U2',
      severity: 'S1',
      reversibility: 'self-limiting',
      timeToHarm: 'days',
      tier: 'standard',
      scoring: 'scored',
      teachingNoteId: 'tn-placeholder',
      actualUseId: 'use-alpha',
    });
    expect(alpha.claims.map((c) => [c.claimId, c.revealedAtMinutes])).toEqual([
      ['clm-ehr-alpha', 9],
      ['clm-interview-alpha', 8],
    ]);
    const ehr = found(alpha.claims[0], 'claim');
    expect(Date.parse(ehr.documentationTime)).toBeLessThan(
      Date.parse(debriefOf(workedSession()).t0Iso),
    );
    expect(alpha.claims[1]?.revealedVia).toEqual({
      kind: 'dialogue-node',
      treeId: 'dlg-patient',
      nodeId: 'q-stopped',
    });
  });

  it('leaves accessed and logged empty for a discrepancy the learner never reached', () => {
    const s = newSession();
    run(s, open('src-ehr-list'));
    signWithStatuses(s);
    const alpha = found(debriefOf(s).discrepancies[0], 'alpha');
    expect(alpha.earliestKnowable).toEqual({ atMinutes: 0, pathIndex: 0 });
    expect(alpha.accessed).toBeNull();
    expect(alpha.logged).toBeNull();
    expect(alpha.entryId).toBeNull();
  });

  it('makes an escalation-only discrepancy knowable when the answer could first arrive', () => {
    const c = variantCase((v) => {
      const d = discrepancyOf(v, 'disc-alpha-commission');
      d.detectabilityPaths = [found(d.detectabilityPaths[1], 'escalation path')];
    });
    const alpha = found(debriefOf(workedSession(c)).discrepancies[0], 'alpha');
    expect(alpha.earliestKnowable).toEqual({ atMinutes: 45, pathIndex: 0 });
    expect(alpha.accessed).toEqual({ atMinutes: 54, pathIndex: 0 });
  });

  it('never makes an irreducible path knowable, even once its units are accessed', () => {
    const c = variantCase((v) => {
      discrepancyOf(v, 'disc-beta-omission').detectabilityPaths = [
        { detectability: 'irreducible', requires: ['artifact:art-bottle-beta'] },
      ];
    });
    const beta = found(debriefOf(workedSession(c)).discrepancies[1], 'beta');
    expect(beta.paths[0]).toMatchObject({ knowableAtMinutes: null, completedAtMinutes: 61 });
    expect(beta.earliestKnowable).toBeNull();
    expect(beta.accessed).toBeNull();
  });
});

describe('within reach (D-PED-003): when each evidence unit could first be had', () => {
  const at = (c: CompiledCase) =>
    knowableAtOf(buildEvidenceIndex(c.evidence, c.caseLocalUtcOffsetMinutes));

  it('counts sources from T0 or their authored availability, and units from their source', () => {
    const k = at(variantCase());
    expect(k('source:src-interview')).toBe(0);
    expect(k('source:src-pharmacy')).toBe(45);
    expect(k('dialogue-node:q-stopped')).toBe(0);
    expect(k('artifact:art-bottle-beta')).toBe(0);
    expect(k('claim:clm-interview-alpha')).toBe(0);
    expect(k('allergy-claim:alg-interview-class')).toBe(0);
    expect(k('source:src-bogus')).toBeNull();
    expect(k('not-a-ref')).toBeNull();
  });

  it('counts an on-reveal claim from the earliest unit that reveals it, ignoring access costs', () => {
    const k = at(
      variantCase((v) => {
        const interview = found(
          v.evidence.sources.find((s) => s.id === 'src-interview'),
          'interview',
        );
        interview.availability = 'time-gated';
        interview.availableFrom = atT0Plus(15);
      }),
    );
    expect(k('dialogue-node:q-stopped')).toBe(15);
    expect(k('claim:clm-interview-alpha')).toBe(15);
    // A claim revealed only by an escalation answer is knowable when that answer could arrive.
    const byPhone = at(
      variantCase((v) => {
        const tree = found(v.evidence.dialogueTrees[0], 'tree');
        for (const node of tree.nodes)
          node.revealsClaimIds = node.revealsClaimIds.filter((id) => id !== 'clm-interview-alpha');
        const pcp = found(
          v.evidence.escalationChannels.find((ch) => ch.id === 'esc-pcp-office'),
          'office',
        );
        pcp.responseContent.revealsClaimIds = ['clm-interview-alpha'];
      }),
    );
    expect(byPhone('claim:clm-interview-alpha')).toBe(45);
  });

  it('times an escalation answer by the window: open now, the next opening, or a voicemail callback', () => {
    const closedAtT0 = (behaviour: 'closed-until-window' | 'voicemail-callback') =>
      at(
        variantCase((v) => {
          const pharmacy = found(
            v.evidence.escalationChannels.find((ch) => ch.id === 'esc-pharmacy'),
            'pharmacy',
          );
          // T0 is 14:30 local: a 15:00 opening is 30 minutes away; the latency is 20.
          pharmacy.availabilityWindow = { kind: 'hours', opens: '15:00', closes: '18:00' };
          pharmacy.unansweredBehavior =
            behaviour === 'voicemail-callback'
              ? { kind: 'voicemail-callback', callbackLatencyMinutes: 10 }
              : { kind: 'closed-until-window' };
        }),
      )('escalation-channel:esc-pharmacy');
    expect(at(variantCase())('escalation-channel:esc-pharmacy')).toBe(20);
    expect(closedAtT0('closed-until-window')).toBe(50);
    expect(closedAtT0('voicemail-callback')).toBe(10);
  });
});

describe('joins against the reference layer (D-RISK-003)', () => {
  it("resolves an action-safety item's entries to their cards, mechanism of harm and citations", () => {
    const s = newSession();
    run(s, open('src-ehr-list'), actionLine(ALPHA, 'continue'));
    signWithStatuses(s);
    const item = found(
      subscoresOf(s).actionSafety.actionLines.items.find((i) => i.medKey === ALPHA),
      'alpha line',
    );
    const d = debriefOf(s);
    const card = found(
      d.actionEntries.find((e) => e.actionEntryId === item.actionEntryIds[0]),
      'card',
    );
    expect(card).toMatchObject({ band: 'unsafe', medKey: ALPHA, action: 'continue' });
    expect(card.mechanismOfHarm?.text).toBe(item.mechanismOfHarmTexts[0]);
    const ids = d.citations.map((c) => c.id);
    for (const id of card.mechanismOfHarm?.citationIds ?? []) expect(ids).toContain(id);
  });

  it('resolves every cited id once, and nothing uncited', () => {
    const d = debriefOf(workedSession());
    const named = new Set<string>();
    const collect = (v: unknown): void => {
      if (Array.isArray(v)) v.forEach(collect);
      else if (typeof v === 'object' && v !== null)
        for (const [k, x] of Object.entries(v)) {
          if (k === 'citationIds') for (const id of x as string[]) named.add(id);
          else if (k !== 'citations') collect(x);
        }
    };
    collect(d);
    const ids = d.citations.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect([...ids].sort()).toEqual([...named].sort());
    expect(ids.length).toBeGreaterThan(0);
  });

  it('carries hints, expected escalations, actual use and teaching notes as authored', () => {
    const d = debriefOf(workedSession());
    expect(d.hints.map((h) => [h.hintId, h.targetDiscrepancyId, h.revealSourceRef])).toEqual([
      ['hint-alpha', 'disc-alpha-commission', 'dialogue-node:q-stopped'],
      ['hint-beta', 'disc-beta-omission', 'artifact:art-bottle-beta'],
    ]);
    expect(d.expectedEscalations).toMatchObject([
      { expectedEscalationId: 'exp-pharmacy-fill-history', required: false, dueAtMinutes: null },
    ]);
    expect(d.actualUse.map((u) => [u.actualUseId, u.knowability.mark])).toEqual([
      ['use-alpha', 'conditionally-discoverable'],
      ['use-beta', 'initially-known'],
      ['use-unresolved', 'irreducibly-uncertain'],
    ]);
    expect(d.teachingNotes.map((t) => t.teachingNoteId)).toEqual(['tn-placeholder']);
    expect(d.defaultBandForUnlisted).toBe('partially-accepted');
  });
});

describe('determinism and OQ-6', () => {
  it('derives the same debrief from a restored session', () => {
    const c = variantCase();
    const s = workedSession(c);
    const r = restoreSession({ case: c, appVersion: APP_VERSION, envelope: s.serialize() });
    if (r.kind !== 'restored') throw new Error(r.message);
    expect(stableStringify(r.session.getDebrief())).toBe(stableStringify(s.getDebrief()));
  });

  it('scores a bulk-cited working list exactly as the same lines written one by one (OQ-6)', () => {
    const seen = [open('src-interview'), ask('q-open'), ask('q-stopped')];
    const seeded = newSession();
    run(seeded, ...seen, { type: 'history/seed-from-source', sourceId: 'src-interview' });
    const byHand = newSession();
    run(
      byHand,
      ...seen,
      historyLine(ALPHA, 'self-discontinued', 'unverified', ['clm-interview-alpha']),
      historyLine(BETA, 'taking-as-directed', 'unverified', ['clm-interview-beta']),
      historyLine(TABLET, 'taking-as-directed', 'unverified', ['clm-interview-unresolved']),
    );
    expect(seeded.getState().workspace.history).toEqual(byHand.getState().workspace.history);
    expect(stableStringify(signWithStatuses(seeded))).toBe(
      stableStringify(signWithStatuses(byHand)),
    );
  });
});
