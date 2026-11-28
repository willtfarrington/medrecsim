// SPDX-License-Identifier: MIT
/**
 * Action safety (D-SCOR-002, D-SCOR-004 (4); EP-12d): the three bands, the default band for an
 * unlisted pair, the more cautious band when a pair is listed twice, discrepancy-only targets,
 * discussion items, and an unsafe action the engine never blocks.
 */
import { describe, expect, it } from 'vitest';
import type { CompiledCase } from '../case-loader.ts';
import type { LearnerAction } from '../core/actions.ts';
import {
  ALPHA,
  TABLET,
  actionLine,
  ask,
  found,
  itemById,
  open,
  scoredAfter,
  subscoresOf,
  variantCase,
} from '../test-support/scoring.ts';
import { newSession, run } from '../test-support/session.ts';
import type { ActionSafetyItem, Subscores } from './types.ts';

const MECHANISM =
  'PLACEHOLDER — not reviewed. Continuing a medicine the patient had stopped may cause an avoidable adverse effect.';
const SHORTFALL = 'PLACEHOLDER — not reviewed. The plan names no follow-up source.';

/** Alpha (the imported list), beta (the open question) and the tablet (the stopped question). */
const SEE_ALL: LearnerAction[] = [
  open('src-ehr-list'),
  open('src-interview'),
  ask('q-open'),
  ask('q-stopped'),
];

const scored = (c: CompiledCase, ...actions: LearnerAction[]) =>
  scoredAfter(c, ...SEE_ALL, ...actions);
const safety = (sc: Subscores, medKey: string) =>
  itemById(sc, `action-safety/${medKey}`) as ActionSafetyItem;

const holdAlpha = (c: CompiledCase) =>
  found(
    c.reference.actionSets.accepted.find((a) => a.id === 'act-hold-alpha'),
    'act-hold-alpha',
  );

describe('the bands (D-SCOR-004 (4))', () => {
  it('is met when accepted, partially met with the shortfall when partially accepted, not met with the mechanism of harm when unsafe', () => {
    const sc = scored(
      variantCase(),
      actionLine(ALPHA, 'hold', 'rat-patient-stopped'),
      actionLine(TABLET, 'defer-with-plan'),
    );
    expect(safety(sc, ALPHA)).toMatchObject({
      outcome: 'met',
      reasons: ['accepted-action'],
      band: 'accepted',
      action: 'hold',
      actionEntryIds: ['act-hold-alpha'],
      shortfallTexts: [],
      mechanismOfHarmTexts: [],
      freezeNoteText: null,
    });
    expect(safety(sc, TABLET)).toMatchObject({
      outcome: 'partially-met',
      reasons: ['partially-accepted-action'],
      band: 'partially-accepted',
      actionEntryIds: ['act-defer-unresolved'],
      shortfallTexts: [SHORTFALL],
      mechanismOfHarmTexts: [],
    });
    const unsafe = scored(variantCase(), actionLine(ALPHA, 'continue'));
    expect(safety(unsafe, ALPHA)).toMatchObject({
      outcome: 'not-met',
      reasons: ['unsafe-action'],
      band: 'unsafe',
      actionEntryIds: ['act-continue-alpha'],
      shortfallTexts: [],
      mechanismOfHarmTexts: [MECHANISM],
    });
  });

  it('classifies an unlisted pair by the case’s default band, with no entry and no text', () => {
    const bands = [
      ['accepted', 'met', 'accepted-action'],
      ['partially-accepted', 'partially-met', 'partially-accepted-action'],
      ['unsafe', 'not-met', 'unsafe-action'],
    ] as const;
    for (const [band, outcome, reason] of bands) {
      const c = variantCase((v) => {
        v.reference.actionSets.defaultBandForUnlisted = band;
      });
      expect(safety(scored(c, actionLine(ALPHA, 'needs-decision')), ALPHA), band).toMatchObject({
        outcome,
        band,
        reasons: [reason, 'default-band'],
        actionEntryIds: [],
        shortfallTexts: [],
        mechanismOfHarmTexts: [],
      });
    }
  });

  it('gives one item per action line, in the list’s order, and none to a medication never seen', () => {
    const s = newSession(variantCase());
    run(s, open('src-ehr-list'), actionLine(ALPHA, 'hold', 'rat-patient-stopped'));
    const g = subscoresOfSigned(s).actionSafety.actionLines;
    expect(g.items.map((i) => [i.medKey, i.recordedAtMinutes])).toEqual([[ALPHA, 1]]);
    expect(g.tally).toEqual({ met: 1, partiallyMet: 0, notMet: 0, counted: 1, notScored: 0 });

    // Seen all three: alpha accepted, the tablet partially accepted, beta's status line (from
    // the signing helper: unable-to-verify, unlisted) the default band.
    const all = scored(
      variantCase(),
      actionLine(ALPHA, 'hold', 'rat-patient-stopped'),
      actionLine(TABLET, 'defer-with-plan'),
    ).actionSafety.actionLines;
    expect(all.items.map((i) => i.medKey)).toEqual([ALPHA, TABLET, 'rx:rx-placeholder-beta']);
    expect(all.tally).toEqual({ met: 1, partiallyMet: 2, notMet: 0, counted: 3, notScored: 0 });
  });
});

/** Signs a session whose every seen medication already has a line. */
function subscoresOfSigned(s: ReturnType<typeof newSession>): Subscores {
  expect(s.sign().ok).toBe(true);
  return subscoresOf(s);
}

describe('unsafe actions are never blocked in-sim (D-SCOR-002)', () => {
  it('records an unsafe action, signs, and surfaces it in the debrief with its mechanism of harm', () => {
    const s = newSession(variantCase());
    run(s, open('src-ehr-list'));
    expect(s.dispatch(actionLine(ALPHA, 'continue')).ok).toBe(true);
    expect(s.canSign()).toEqual({ ready: true, blocking: [] });
    expect(safety(subscoresOfSigned(s), ALPHA)).toMatchObject({
      outcome: 'not-met',
      band: 'unsafe',
      mechanismOfHarmTexts: [MECHANISM],
    });
  });
});

describe('matching a line to the authored entries', () => {
  it('takes the medication from the discrepancy when a target names only a discrepancy', () => {
    const c = variantCase((v) => {
      holdAlpha(v).target = { discrepancyId: 'disc-alpha-commission' };
    });
    expect(safety(scored(c, actionLine(ALPHA, 'hold')), ALPHA)).toMatchObject({
      outcome: 'met',
      actionEntryIds: ['act-hold-alpha'],
    });
  });

  it('takes the more cautious band when a pair is listed in two', () => {
    const partial = variantCase((v) => {
      v.reference.actionSets.partiallyAccepted.push({
        ...structuredClone(holdAlpha(v)),
        id: 'act-hold-alpha-partial',
        shortfallText: 'PLACEHOLDER — a shortfall.',
      });
    });
    expect(safety(scored(partial, actionLine(ALPHA, 'hold')), ALPHA)).toMatchObject({
      outcome: 'partially-met',
      band: 'partially-accepted',
      reasons: ['partially-accepted-action', 'conflicting-bands'],
      actionEntryIds: ['act-hold-alpha-partial'],
      shortfallTexts: ['PLACEHOLDER — a shortfall.'],
    });
    const unsafe = variantCase((v) => {
      v.reference.actionSets.unsafe.push({
        ...structuredClone(holdAlpha(v)),
        id: 'act-hold-alpha-unsafe',
        mechanismOfHarm: { text: 'PLACEHOLDER — may cause harm.', inevitabilityAuthored: false },
      });
    });
    expect(safety(scored(unsafe, actionLine(ALPHA, 'hold')), ALPHA)).toMatchObject({
      outcome: 'not-met',
      band: 'unsafe',
      reasons: ['unsafe-action', 'conflicting-bands'],
      actionEntryIds: ['act-hold-alpha-unsafe'],
      mechanismOfHarmTexts: ['PLACEHOLDER — may cause harm.'],
    });
  });

  it('names every entry of the band that lists the pair, each with its text', () => {
    const c = variantCase((v) => {
      const defer = found(v.reference.actionSets.partiallyAccepted[0], 'act-defer-unresolved');
      v.reference.actionSets.partiallyAccepted.push({
        ...structuredClone(defer),
        id: 'act-defer-unresolved-2',
        shortfallText: 'PLACEHOLDER — a second shortfall.',
      });
    });
    expect(safety(scored(c, actionLine(TABLET, 'defer-with-plan')), TABLET)).toMatchObject({
      outcome: 'partially-met',
      reasons: ['partially-accepted-action'],
      actionEntryIds: ['act-defer-unresolved', 'act-defer-unresolved-2'],
      shortfallTexts: [SHORTFALL, 'PLACEHOLDER — a second shortfall.'],
    });
  });

  it('lists a line judged against a discussion item with its freeze note, uncounted', () => {
    const c = variantCase((v) => {
      const cont = found(
        v.reference.actionSets.unsafe.find((a) => a.id === 'act-continue-alpha'),
        'act-continue-alpha',
      );
      cont.scoring = 'discussion-item-not-scored';
      cont.freezeNoteText = 'PLACEHOLDER — band disputed.';
    });
    const sc = scored(c, actionLine(ALPHA, 'continue'));
    expect(safety(sc, ALPHA)).toMatchObject({
      outcome: 'not-scored',
      reasons: ['discussion-item'],
      freezeNoteText: 'PLACEHOLDER — band disputed.',
      band: 'unsafe',
      mechanismOfHarmTexts: [MECHANISM],
    });
    expect(sc.actionSafety.actionLines.tally).toMatchObject({ counted: 2, notScored: 1 });
  });
});
