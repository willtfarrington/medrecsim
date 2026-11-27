// SPDX-License-Identifier: MIT
/**
 * Information seeking (D-SCOR-004 (3); D-SCOR-005 (1)–(2)): the bands of each item kind —
 * coverage, sufficiency, prioritization — on the exemplar and on in-memory variants of it.
 * Exemplar costs: interview and artifacts 0 min, imported list 1, discharge summary 3, q-open 5,
 * q-stopped 3, the bottle 2; the prescriber office answers in 45 (open at T0), the senior in 10.
 */
import { describe, expect, it } from 'vitest';
import type { CompiledCase } from '../case-loader.ts';
import type { LearnerAction } from '../core/actions.ts';
import {
  discrepancyOf,
  itemById,
  setYield,
  signWithStatuses,
  variantCase,
} from '../test-support/scoring.ts';
import { newSession, run } from '../test-support/session.ts';
import type { Subscores } from './types.ts';

const open = (sourceId: string): LearnerAction => ({ type: 'open-source', sourceId });
const ask = (nodeId: string): LearnerAction => ({ type: 'ask', treeId: 'dlg-patient', nodeId });
const examine = (artifactId: string): LearnerAction => ({ type: 'examine-artifact', artifactId });
const escalate = (channelId: string): LearnerAction => ({ type: 'escalate', channelId });
const awaitReply = (channelId: string): LearnerAction => ({ type: 'await-escalation', channelId });

function scored(c: CompiledCase, ...actions: LearnerAction[]): Subscores {
  const s = newSession(c);
  run(s, ...actions);
  return signWithStatuses(s);
}

/** Alpha U3 and beta U4, so both carry a prioritization item; the exemplar's yield tags. */
function urgent(edit: (c: CompiledCase) => void = () => undefined): CompiledCase {
  return variantCase((c) => {
    discrepancyOf(c, 'disc-alpha-commission').urgency = 'U3';
    discrepancyOf(c, 'disc-beta-omission').urgency = 'U4';
    edit(c);
  });
}

const ALPHA_ID = 'disc-alpha-commission';
const BETA_ID = 'disc-beta-omission';

describe('coverage: one item per critical-tagged unit', () => {
  it('is met when the unit was accessed before signature, not met otherwise', () => {
    const sc = scored(variantCase(), open('src-artifacts'), examine('art-bottle-beta'));
    const g = sc.informationSeeking.coverage;
    expect(g.items.map((i) => i.id)).toEqual([
      'coverage/dialogue-node:q-stopped',
      'coverage/artifact:art-bottle-beta',
    ]);
    expect(itemById(sc, 'coverage/artifact:art-bottle-beta')).toMatchObject({
      outcome: 'met',
      reasons: ['accessed'],
      accessedAtMinutes: 2,
    });
    expect(itemById(sc, 'coverage/dialogue-node:q-stopped')).toMatchObject({
      outcome: 'not-met',
      reasons: ['not-accessed'],
      accessedAtMinutes: null,
    });
    expect(g.tally).toEqual({ met: 1, partiallyMet: 0, notMet: 1, counted: 2, notScored: 0 });
  });

  it('counts an escalation once answered; a response still pending at signature is no access', () => {
    const c = variantCase((v) => setYield(v, { 'escalation-channel:esc-pcp-office': 'critical' }));
    const answered = scored(c, escalate('esc-pcp-office'), awaitReply('esc-pcp-office'));
    expect(itemById(answered, 'coverage/escalation-channel:esc-pcp-office')).toMatchObject({
      outcome: 'met',
      accessedAtMinutes: 45,
    });
    const pending = scored(c, escalate('esc-pcp-office'));
    expect(itemById(pending, 'coverage/escalation-channel:esc-pcp-office')).toMatchObject({
      outcome: 'not-met',
      accessedAtMinutes: null,
    });
  });
});

describe('sufficiency: one item per discrepancy', () => {
  it('is met when every unit of one detectability path was accessed', () => {
    const sc = scored(variantCase(), open('src-interview'), ask('q-open'));
    expect(itemById(sc, `sufficiency/${BETA_ID}`)).toMatchObject({
      outcome: 'met',
      reasons: ['path-complete'],
      paths: [
        { detectability: 'artifact-dependent', accessed: [] },
        { detectability: 'interview-elicited', accessed: ['dialogue-node:q-open'] },
      ],
    });
  });

  it('is partially met when a path was begun but none completed', () => {
    const sc = scored(variantCase(), open('src-ehr-list'));
    expect(itemById(sc, `sufficiency/${ALPHA_ID}`)).toMatchObject({
      outcome: 'partially-met',
      reasons: ['path-begun'],
    });
  });

  it('is not met when no path was begun', () => {
    const sc = scored(variantCase());
    expect(itemById(sc, `sufficiency/${ALPHA_ID}`)).toMatchObject({
      outcome: 'not-met',
      reasons: ['no-path-begun'],
    });
    expect(sc.informationSeeking.sufficiency.tally).toEqual({
      met: 0,
      partiallyMet: 0,
      notMet: 2,
      counted: 2,
      notScored: 0,
    });
  });

  it('completes an escalation-dependent path when the answer arrives before signature', () => {
    const c = variantCase();
    const steps = [open('src-ehr-list'), escalate('esc-pcp-office')];
    expect(itemById(scored(c, ...steps), `sufficiency/${ALPHA_ID}`).outcome).toBe('partially-met');
    expect(
      itemById(scored(c, ...steps, awaitReply('esc-pcp-office')), `sufficiency/${ALPHA_ID}`)
        .outcome,
    ).toBe('met');
  });
});

describe('prioritization: one item per U3/U4 discrepancy (D-SCOR-005 (1))', () => {
  it('has no items when no discrepancy is U3 or U4 (the exemplar as authored)', () => {
    const g = scored(variantCase()).informationSeeking.prioritization;
    expect(g.items).toEqual([]);
    expect(g.tally).toEqual({ met: 0, partiallyMet: 0, notMet: 0, counted: 0, notScored: 0 });
  });

  it('is met when one path’s critical units came before the first low-yield read', () => {
    const sc = scored(
      urgent(),
      open('src-artifacts'),
      examine('art-bottle-beta'),
      open('src-discharge'),
    );
    expect(itemById(sc, `prioritization/${BETA_ID}`)).toMatchObject({
      outcome: 'met',
      reasons: ['critical-before-low-yield'],
      urgency: 'U4',
      pathIndex: 0,
      criticalReachedAtMinutes: 2,
      firstLowYieldAtMinutes: 5,
    });
  });

  it('is partially met when they came only after a low-yield read', () => {
    const sc = scored(
      urgent(),
      open('src-discharge'),
      open('src-artifacts'),
      examine('art-bottle-beta'),
    );
    expect(itemById(sc, `prioritization/${BETA_ID}`)).toMatchObject({
      outcome: 'partially-met',
      reasons: ['critical-after-low-yield'],
      criticalReachedAtMinutes: 5,
      firstLowYieldAtMinutes: 3,
    });
  });

  it('is not met when no path’s critical units were all accessed', () => {
    const sc = scored(urgent(), open('src-discharge'));
    for (const id of [ALPHA_ID, BETA_ID]) {
      expect(itemById(sc, `prioritization/${id}`)).toMatchObject({
        outcome: 'not-met',
        reasons: ['critical-not-accessed'],
        pathIndex: null,
      });
    }
  });

  it('counts an access in the same simulated minute as the low-yield read as before it', () => {
    const c = urgent((v) => {
      setYield(v, { 'source:src-interview': 'critical', 'source:src-artifacts': 'low-yield' });
      const path = discrepancyOf(v, BETA_ID).detectabilityPaths[1];
      if (path !== undefined) path.requires = ['source:src-interview'];
    });
    // Both sources cost nothing: the low-yield one opens first, in the same minute.
    const sc = scored(c, open('src-artifacts'), open('src-interview'));
    expect(itemById(sc, `prioritization/${BETA_ID}`)).toMatchObject({
      outcome: 'met',
      pathIndex: 1,
      criticalReachedAtMinutes: 0,
      firstLowYieldAtMinutes: 0,
    });
  });

  it('needs one path only: alpha met through the escalation path, q-stopped never asked', () => {
    const c = urgent((v) =>
      setYield(v, {
        'dialogue-node:q-stopped': 'critical',
        'escalation-channel:esc-pcp-office': 'critical',
        'source:src-discharge': 'low-yield',
      }),
    );
    const sc = scored(
      c,
      open('src-ehr-list'),
      escalate('esc-pcp-office'),
      awaitReply('esc-pcp-office'),
      open('src-discharge'),
    );
    expect(itemById(sc, `prioritization/${ALPHA_ID}`)).toMatchObject({
      outcome: 'met',
      pathIndex: 1,
      criticalReachedAtMinutes: 46,
      firstLowYieldAtMinutes: 49,
    });
  });

  it('reaches a path when the last of its critical units is accessed', () => {
    const c = urgent((v) => {
      setYield(v, {
        'claim:clm-ehr-alpha': 'critical',
        'dialogue-node:q-stopped': 'critical',
        'source:src-discharge': 'low-yield',
      });
      const alpha = discrepancyOf(v, ALPHA_ID);
      alpha.detectabilityPaths = alpha.detectabilityPaths.slice(0, 1);
    });
    const interview = [open('src-interview'), ask('q-open'), ask('q-stopped')];
    const met = scored(c, ...interview, open('src-ehr-list'));
    expect(itemById(met, `prioritization/${ALPHA_ID}`)).toMatchObject({
      outcome: 'met',
      criticalReachedAtMinutes: 9,
    });
    const late = scored(c, ...interview, open('src-discharge'), open('src-ehr-list'));
    expect(itemById(late, `prioritization/${ALPHA_ID}`)).toMatchObject({
      outcome: 'partially-met',
      criticalReachedAtMinutes: 12,
      firstLowYieldAtMinutes: 11,
    });
  });

  it('never takes an escalation’s answer as the low-yield access (D-SCOR-005 (2))', () => {
    const c = urgent((v) =>
      setYield(v, {
        'artifact:art-bottle-beta': 'critical',
        'escalation-channel:esc-senior': 'low-yield',
        'source:src-discharge': 'low-yield',
      }),
    );
    const bottle = [open('src-artifacts'), examine('art-bottle-beta')];
    const called = scored(c, escalate('esc-senior'), awaitReply('esc-senior'), ...bottle);
    expect(itemById(called, `prioritization/${BETA_ID}`)).toMatchObject({
      outcome: 'met',
      criticalReachedAtMinutes: 12,
      firstLowYieldAtMinutes: null,
    });
    const read = scored(c, open('src-discharge'), ...bottle);
    expect(itemById(read, `prioritization/${BETA_ID}`).outcome).toBe('partially-met');
  });

  it('never takes a claim first revealed by an escalation as the low-yield access', () => {
    const c = urgent((v) => {
      setYield(v, {
        'artifact:art-bottle-beta': 'critical',
        'claim:clm-interview-unresolved': 'low-yield',
      });
      const senior = v.evidence.escalationChannels.find((ch) => ch.id === 'esc-senior');
      if (senior !== undefined)
        senior.responseContent.revealsClaimIds = ['clm-interview-unresolved'];
    });
    const bottle = [open('src-artifacts'), examine('art-bottle-beta')];
    const viaCall = scored(c, escalate('esc-senior'), awaitReply('esc-senior'), ...bottle);
    expect(itemById(viaCall, `prioritization/${BETA_ID}`)).toMatchObject({
      outcome: 'met',
      firstLowYieldAtMinutes: null,
    });
    const viaQuestion = scored(
      c,
      open('src-interview'),
      ask('q-open'),
      ask('q-stopped'),
      ...bottle,
    );
    expect(itemById(viaQuestion, `prioritization/${BETA_ID}`)).toMatchObject({
      outcome: 'partially-met',
      firstLowYieldAtMinutes: 8,
    });
  });

  it('lists a U3/U4 discrepancy with no critical unit on any path as not scored', () => {
    const c = urgent((v) => setYield(v, { 'source:src-discharge': 'low-yield' }));
    const g = scored(c, open('src-artifacts'), examine('art-bottle-beta')).informationSeeking
      .prioritization;
    for (const item of g.items) {
      expect(item).toMatchObject({ outcome: 'not-scored', reasons: ['no-critical-unit-authored'] });
    }
    expect(g.tally).toEqual({ met: 0, partiallyMet: 0, notMet: 0, counted: 0, notScored: 2 });
  });
});

describe('discussion items (D-RISK-004)', () => {
  it('are listed with their freeze note and not counted', () => {
    const c = urgent((v) => {
      const beta = discrepancyOf(v, BETA_ID);
      beta.scoring = 'discussion-item-not-scored';
      beta.freezeNoteText = 'PLACEHOLDER — under re-review.';
    });
    const sc = scored(c, open('src-artifacts'), examine('art-bottle-beta'));
    for (const id of [`sufficiency/${BETA_ID}`, `prioritization/${BETA_ID}`]) {
      expect(itemById(sc, id)).toMatchObject({
        outcome: 'not-scored',
        reasons: ['discussion-item'],
        freezeNoteText: 'PLACEHOLDER — under re-review.',
      });
    }
    expect(itemById(sc, `sufficiency/${BETA_ID}`)).toMatchObject({
      paths: [{ accessed: ['artifact:art-bottle-beta'] }, { accessed: [] }],
    });
    expect(sc.informationSeeking.sufficiency.tally).toMatchObject({ counted: 1, notScored: 1 });
    expect(sc.informationSeeking.prioritization.tally).toMatchObject({ counted: 1, notScored: 1 });
  });
});
