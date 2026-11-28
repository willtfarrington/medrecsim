// SPDX-License-Identifier: MIT
/**
 * Uncertainty & escalation (D-SCOR-004 (5), D-SCOR-006; EP-12d): required escalations against
 * their `byTime`, false certainty judged only on the working-history line, and the resolvable
 * discrepancies a log entry stands for, with a deferral's pointer to the missed path.
 */
import { describe, expect, it } from 'vitest';
import type { CompiledCase } from '../case-loader.ts';
import type { Confidence } from '../core/actions.ts';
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
  itemById,
  logEntry,
  open,
  scoredAfter as scored,
  signWithStatuses,
  variantCase,
} from '../test-support/scoring.ts';
import { newSession, run } from '../test-support/session.ts';
import type {
  FalseCertaintyItem,
  RequiredEscalationItem,
  ResolvableDiscrepancyItem,
  Subscores,
} from './types.ts';

const ALPHA_ID = 'disc-alpha-commission';
const BETA_ID = 'disc-beta-omission';
const STALE = { type: 'commission', mechanism: 'stale-record-propagation' } as const;
const OMISSION = { type: 'omission', mechanism: 'data-fragmentation' } as const;

/** The exemplar with its (optional) pharmacy escalation made required, due `byMinutes` after T0. */
function requiredPharmacy(byMinutes?: number): CompiledCase {
  return variantCase((c) => {
    const x = found(c.reference.expectedEscalations[0], 'expected escalation');
    x.required = true;
    if (byMinutes !== undefined) x.byTime = atT0Plus(byMinutes);
  });
}

describe('required escalations (D-SCOR-004 (5))', () => {
  const required = (sc: Subscores) =>
    itemById(sc, 'required-escalation/exp-pharmacy-fill-history') as RequiredEscalationItem;

  it('is met when initiated by its byTime, the same minute counting', () => {
    // The discharge summary costs 3 minutes, so the call goes out at minute 3, its byTime.
    const sc = scored(requiredPharmacy(3), open('src-discharge'), escalate('esc-pharmacy'));
    expect(required(sc)).toMatchObject({
      outcome: 'met',
      reasons: ['initiated'],
      expectedEscalationId: 'exp-pharmacy-fill-history',
      channelId: 'esc-pharmacy',
      dueAtMinutes: 3,
      initiatedAtMinutes: 3,
      freezeNoteText: null,
    });
    expect(required(sc).whyText).toMatch(/^PLACEHOLDER/);
  });

  it('is partially met when the first attempt comes after its byTime', () => {
    const sc = scored(requiredPharmacy(2), open('src-discharge'), escalate('esc-pharmacy'));
    expect(required(sc)).toMatchObject({
      outcome: 'partially-met',
      reasons: ['initiated-late'],
      dueAtMinutes: 2,
      initiatedAtMinutes: 3,
    });
  });

  it('is not met when never initiated; with no byTime authored, any attempt before signature is met', () => {
    expect(required(scored(requiredPharmacy(60)))).toMatchObject({
      outcome: 'not-met',
      reasons: ['never-initiated'],
      dueAtMinutes: 60,
      initiatedAtMinutes: null,
    });
    const late = scored(requiredPharmacy(), open('src-discharge'), escalate('esc-pharmacy'));
    expect(required(late)).toMatchObject({
      outcome: 'met',
      reasons: ['initiated'],
      dueAtMinutes: null,
      initiatedAtMinutes: 3,
    });
  });

  it('counts any attempt, a call to a closed channel included (D-WF-005)', () => {
    const c = requiredPharmacy(5);
    const pharmacy = found(
      c.evidence.escalationChannels.find((ch) => ch.id === 'esc-pharmacy'),
      'esc-pharmacy',
    );
    pharmacy.availabilityWindow = { kind: 'hours', opens: '09:00', closes: '10:00' };
    const s = newSession(c);
    run(s, escalate('esc-pharmacy'));
    expect(s.getState().escalations.map((e) => e.outcome)).toEqual(['closed']);
    expect(required(signWithStatuses(s))).toMatchObject({ outcome: 'met', initiatedAtMinutes: 0 });
  });

  it('makes no item of an optional or unlisted escalation, however many are made', () => {
    const sc = scored(variantCase(), escalate('esc-pharmacy'), escalate('esc-senior'));
    expect(sc.uncertaintyAndEscalation.requiredEscalations.items).toEqual([]);
  });
});

describe('false certainty, judged only on a working-history line (D-SCOR-006)', () => {
  const falseCertainty = (sc: Subscores) =>
    itemById(sc, `false-certainty/${TABLET}`) as FalseCertaintyItem;
  const SEE_TABLET = [open('src-interview'), ask('q-open'), ask('q-stopped')];
  const tabletLine = (confidence: Confidence) =>
    historyLine(TABLET, 'taking-as-directed', confidence, ['clm-interview-unresolved']);

  it('is met when the line keeps the uncertainty, not met when it marks the medication verified', () => {
    for (const confidence of ['probable', 'unverified'] as const) {
      expect(
        falseCertainty(scored(variantCase(), ...SEE_TABLET, tabletLine(confidence))),
        confidence,
      ).toMatchObject({
        outcome: 'met',
        reasons: ['uncertainty-kept'],
        confidence,
        medKey: TABLET,
        actualUseIds: ['use-unresolved'],
      });
    }
    expect(
      falseCertainty(scored(variantCase(), ...SEE_TABLET, tabletLine('verified'))),
    ).toMatchObject({ outcome: 'not-met', reasons: ['marked-verified'], confidence: 'verified' });
  });

  it('lists a medication with no history line, seen or never seen, and counts it neither way', () => {
    const seen = scored(variantCase(), ...SEE_TABLET);
    expect(falseCertainty(seen)).toMatchObject({
      outcome: 'not-scored',
      reasons: ['no-history-line'],
      confidence: null,
    });
    const unseen = scored(variantCase());
    expect(falseCertainty(unseen)).toMatchObject({
      outcome: 'not-scored',
      reasons: ['no-history-line'],
    });
    expect(unseen.uncertaintyAndEscalation.falseCertainty.tally).toEqual({
      met: 0,
      partiallyMet: 0,
      notMet: 0,
      counted: 0,
      notScored: 1,
    });
  });

  it('gives one item per irreducibly uncertain medication, naming each such fact, and none to the others', () => {
    const c = variantCase((v) => {
      const use = found(
        v.reference.actualUseState.find((u) => u.id === 'use-unresolved'),
        'use-unresolved',
      );
      v.reference.actualUseState.push({ ...structuredClone(use), id: 'use-unresolved-2' });
    });
    const g = scored(c, open('src-ehr-list')).uncertaintyAndEscalation.falseCertainty;
    expect(g.items.map((i) => [i.medKey, i.actualUseIds])).toEqual([
      [TABLET, ['use-unresolved', 'use-unresolved-2']],
    ]);
  });
});

describe('resolvable discrepancies the learner logged (D-SCOR-004 (5))', () => {
  const resolvable = (sc: Subscores, id: string) =>
    itemById(sc, `resolvable-discrepancy/${id}`) as ResolvableDiscrepancyItem;

  it('is met when logged and the medication is not deferred', () => {
    const sc = scored(
      variantCase(),
      open('src-ehr-list'),
      logEntry('dl-1', ALPHA, STALE, ['clm-ehr-alpha']),
      actionLine(ALPHA, 'hold', 'rat-patient-stopped'),
    );
    expect(resolvable(sc, ALPHA_ID)).toMatchObject({
      outcome: 'met',
      reasons: ['logged-not-deferred'],
      entryId: 'dl-1',
      action: 'hold',
      freezeNoteText: null,
    });
  });

  it('is partially met when deferred with a plan, its paths pointing to what was left unread', () => {
    const sc = scored(
      variantCase(),
      open('src-ehr-list'),
      logEntry('dl-1', ALPHA, STALE),
      actionLine(ALPHA, 'defer-with-plan'),
    );
    expect(resolvable(sc, ALPHA_ID)).toMatchObject({
      outcome: 'partially-met',
      reasons: ['deferred-resolvable'],
      action: 'defer-with-plan',
      paths: [
        {
          detectability: 'cross-source-conflict',
          requires: ['claim:clm-ehr-alpha', 'dialogue-node:q-stopped'],
          accessed: ['claim:clm-ehr-alpha'],
        },
        {
          detectability: 'escalation-dependent',
          requires: ['claim:clm-ehr-alpha', 'escalation-channel:esc-pcp-office'],
          accessed: ['claim:clm-ehr-alpha'],
        },
      ],
    });
    expect(sc.uncertaintyAndEscalation.resolvableDiscrepancies.tally).toEqual({
      met: 0,
      partiallyMet: 1,
      notMet: 0,
      counted: 1,
      notScored: 0,
    });
  });

  it('makes no item of a discrepancy never logged, or of one with an irreducible path', () => {
    const c = variantCase((v) => {
      discrepancyOf(v, BETA_ID).detectabilityPaths = [
        { detectability: 'irreducible', requires: ['dialogue-node:q-open'] },
      ];
    });
    const sc = scored(
      c,
      open('src-interview'),
      ask('q-open'),
      logEntry('dl-1', BETA, OMISSION),
      actionLine(BETA, 'defer-with-plan'),
    );
    expect(sc.uncertaintyAndEscalation.resolvableDiscrepancies.items).toEqual([]);
  });

  it('reads no action when the logged medication was never seen (and so has no line)', () => {
    const sc = scored(variantCase(), logEntry('dl-1', ALPHA, STALE));
    expect(resolvable(sc, ALPHA_ID)).toMatchObject({ outcome: 'met', action: null });
  });

  it('lists a discussion item with its freeze note, uncounted', () => {
    const c = variantCase((v) => {
      const alpha = discrepancyOf(v, ALPHA_ID);
      alpha.scoring = 'discussion-item-not-scored';
      alpha.freezeNoteText = 'PLACEHOLDER — classification disputed.';
    });
    const sc = scored(
      c,
      open('src-ehr-list'),
      logEntry('dl-1', ALPHA, STALE),
      actionLine(ALPHA, 'defer-with-plan'),
    );
    expect(resolvable(sc, ALPHA_ID)).toMatchObject({
      outcome: 'not-scored',
      reasons: ['discussion-item'],
      freezeNoteText: 'PLACEHOLDER — classification disputed.',
    });
  });
});
