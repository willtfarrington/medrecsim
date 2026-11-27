// SPDX-License-Identifier: MIT
/**
 * Discrepancy detection (D-SCOR-004 (1)–(2); D-SCOR-005 (3)): the display tiers, the bands, the
 * reveal-source rule, and the matching of log entries to authored discrepancies (the technical
 * call logged in the EP-12b brief).
 */
import { describe, expect, it } from 'vitest';
import { SEVERITIES, URGENCIES } from '@medrecsim/schema/vocab';
import type { CompiledCase } from '../case-loader.ts';
import type { LearnerAction } from '../core/actions.ts';
import {
  ALPHA,
  TABLET,
  discrepancyOf,
  hintTriple,
  itemById,
  logEntry,
  signWithStatuses,
  variantCase,
} from '../test-support/scoring.ts';
import { newSession, run } from '../test-support/session.ts';
import { displayTier } from './detection.ts';
import type { Subscores } from './types.ts';

const ALPHA_ID = 'disc-alpha-commission';
const BETA_ID = 'disc-beta-omission';
const DOSE_ID = 'disc-alpha-dose';
const STALE = { type: 'commission', mechanism: 'stale-record-propagation' } as const;
const DOSE = { type: 'wrong-dose', mechanism: 'transcription-error' } as const;
const WRONG = { type: 'omission', mechanism: 'data-fragmentation' } as const;

function scored(c: CompiledCase, ...actions: LearnerAction[]): Subscores {
  const s = newSession(c);
  run(s, ...actions);
  return signWithStatuses(s);
}

const detection = (sc: Subscores, id: string) => itemById(sc, `detection/${id}`);

/** A second discrepancy on alpha (a wrong dose), with its own hint. */
function twoOnAlpha(edit: (c: CompiledCase) => void = () => undefined): CompiledCase {
  return variantCase((c) => {
    const alpha = discrepancyOf(c, ALPHA_ID);
    c.reference.discrepancies.push({
      ...structuredClone(alpha),
      id: DOSE_ID,
      title: 'PLACEHOLDER — a second discrepancy on the same medicine',
      ...DOSE,
    });
    const hint = c.reference.hints.find((h) => h.id === 'hint-alpha');
    if (hint !== undefined)
      c.reference.hints.push({
        ...structuredClone(hint),
        id: 'hint-alpha-dose',
        targetDiscrepancyId: DOSE_ID,
      });
    edit(c);
  });
}

describe('display tiers: the higher of the two axes (D-SCOR-004 (1))', () => {
  it('labels every (urgency, severity) pair by the rule', () => {
    for (const u of URGENCIES) {
      for (const s of SEVERITIES) {
        const expected =
          u === 'U4' || s === 'S3' || s === 'S4'
            ? 'critical'
            : u === 'U3' || s === 'S2'
              ? 'elevated'
              : 'standard';
        expect(displayTier(u, s), `${u}/${s}`).toBe(expected);
      }
    }
    expect(displayTier('U2', 'S1')).toBe('standard');
    expect(displayTier('U1', 'S2')).toBe('elevated');
    expect(displayTier('U1', 'S3')).toBe('critical');
  });

  it('groups the items by tier, one tally each, nothing counted across tiers', () => {
    const c = variantCase((v) => {
      discrepancyOf(v, ALPHA_ID).urgency = 'U3';
      discrepancyOf(v, BETA_ID).severity = 'S3';
    });
    const d = scored(c, logEntry('dl-1', ALPHA, STALE)).discrepancyDetection;
    expect(d.critical.items.map((i) => i.discrepancyId)).toEqual([BETA_ID]);
    expect(d.elevated.items.map((i) => i.discrepancyId)).toEqual([ALPHA_ID]);
    expect(d.standard.items).toEqual([]);
    expect(d.elevated.tally).toEqual({
      met: 1,
      partiallyMet: 0,
      notMet: 0,
      counted: 1,
      notScored: 0,
    });
    expect(d.critical.tally).toEqual({
      met: 0,
      partiallyMet: 0,
      notMet: 1,
      counted: 1,
      notScored: 0,
    });
  });
});

describe('the bands', () => {
  it('is met when logged with the discrepancy’s own classification; not met when absent', () => {
    const sc = scored(
      variantCase(),
      { type: 'open-source', sourceId: 'src-ehr-list' },
      logEntry('dl-1', ALPHA, STALE, ['clm-ehr-alpha']),
    );
    expect(detection(sc, ALPHA_ID)).toMatchObject({
      outcome: 'met',
      reasons: ['logged-accepted-classification'],
      tier: 'standard',
      entryId: 'dl-1',
    });
    expect(detection(sc, BETA_ID)).toMatchObject({
      outcome: 'not-met',
      reasons: ['not-logged'],
      entryId: null,
    });
    expect(sc.discrepancyDetection.standard.tally).toEqual({
      met: 1,
      partiallyMet: 0,
      notMet: 1,
      counted: 2,
      notScored: 0,
    });
  });

  it('is met with an accepted alternative classification', () => {
    const alt = {
      type: 'status-discrepancy',
      mechanism: 'prescriber-change-undocumented',
    } as const;
    const c = variantCase((v) => {
      discrepancyOf(v, ALPHA_ID).acceptedClassifications = [alt];
    });
    expect(detection(scored(c, logEntry('dl-1', ALPHA, alt)), ALPHA_ID).outcome).toBe('met');
  });

  it('is partially met when misclassified or unclassified', () => {
    expect(
      detection(scored(variantCase(), logEntry('dl-1', ALPHA, WRONG)), ALPHA_ID),
    ).toMatchObject({ outcome: 'partially-met', reasons: ['misclassified'] });
    expect(detection(scored(variantCase(), logEntry('dl-1', ALPHA, null)), ALPHA_ID)).toMatchObject(
      {
        outcome: 'partially-met',
        reasons: ['unclassified'],
      },
    );
  });

  it('accepts a secondary mechanism only when the discrepancy lists it as accepted', () => {
    const c = variantCase((v) => {
      discrepancyOf(v, ALPHA_ID).secondaryMechanisms = ['transcription-error'];
    });
    const secondary = { type: 'commission', mechanism: 'transcription-error' } as const;
    expect(detection(scored(c, logEntry('dl-1', ALPHA, secondary)), ALPHA_ID).outcome).toBe(
      'partially-met',
    );
  });

  it('lists a discussion item with its freeze note, uncounted', () => {
    const c = variantCase((v) => {
      const alpha = discrepancyOf(v, ALPHA_ID);
      alpha.scoring = 'discussion-item-not-scored';
      alpha.freezeNoteText = 'PLACEHOLDER — classification disputed.';
    });
    const sc = scored(c, logEntry('dl-1', ALPHA, STALE));
    expect(detection(sc, ALPHA_ID)).toMatchObject({
      outcome: 'not-scored',
      reasons: ['discussion-item'],
      freezeNoteText: 'PLACEHOLDER — classification disputed.',
      entryId: 'dl-1',
    });
    expect(sc.discrepancyDetection.standard.tally).toMatchObject({ counted: 1, notScored: 1 });
  });

  it('lists a discrepancy that names no medication as not loggable yet, uncounted', () => {
    const c = variantCase((v) => {
      discrepancyOf(v, BETA_ID).involves = { allergyClaimIds: ['alg-ehr-nka'] };
    });
    expect(detection(scored(c), BETA_ID)).toMatchObject({
      outcome: 'not-scored',
      reasons: ['not-loggable'],
    });
  });
});

describe('reveal-source hints (D-SCOR-004 (2))', () => {
  it('makes a find after the reveal-source grade "found with support"', () => {
    const sc = scored(variantCase(), ...hintTriple('hint-alpha'), logEntry('dl-1', ALPHA, STALE));
    expect(detection(sc, ALPHA_ID)).toMatchObject({
      outcome: 'partially-met',
      reasons: ['found-with-support'],
    });
    const both = scored(variantCase(), ...hintTriple('hint-alpha'), logEntry('dl-1', ALPHA, WRONG));
    expect(detection(both, ALPHA_ID).reasons).toEqual(['misclassified', 'found-with-support']);
  });

  it('changes nothing when it follows the find, stops short of reveal-source, or targets another discrepancy', () => {
    const after = scored(
      variantCase(),
      logEntry('dl-1', ALPHA, STALE),
      ...hintTriple('hint-alpha'),
    );
    expect(detection(after, ALPHA_ID).outcome).toBe('met');
    const short = scored(
      variantCase(),
      ...hintTriple('hint-alpha').slice(0, 2),
      logEntry('dl-1', ALPHA, STALE),
    );
    expect(detection(short, ALPHA_ID).outcome).toBe('met');
    const other = scored(variantCase(), ...hintTriple('hint-beta'), logEntry('dl-1', ALPHA, STALE));
    expect(detection(other, ALPHA_ID).outcome).toBe('met');
  });

  it('keeps the first find through a remove and a re-log (one discrepancy on the medication)', () => {
    const sc = scored(
      variantCase(),
      logEntry('dl-1', ALPHA, STALE),
      { type: 'discrepancy/remove', entryId: 'dl-1' },
      ...hintTriple('hint-alpha'),
      logEntry('dl-2', ALPHA, STALE),
    );
    expect(detection(sc, ALPHA_ID)).toMatchObject({ outcome: 'met', entryId: 'dl-2' });
  });

  it('times each find by its own entry when a medication has several discrepancies', () => {
    const sc = scored(
      twoOnAlpha(),
      logEntry('dl-1', ALPHA, STALE),
      ...hintTriple('hint-alpha-dose'),
      logEntry('dl-2', ALPHA, DOSE),
    );
    expect(detection(sc, ALPHA_ID)).toMatchObject({ outcome: 'met', entryId: 'dl-1' });
    expect(detection(sc, DOSE_ID)).toMatchObject({
      outcome: 'partially-met',
      reasons: ['found-with-support'],
      entryId: 'dl-2',
    });
  });
});

describe('matching log entries to discrepancies', () => {
  it('pairs accepted classifications first, as many as possible', () => {
    // Alpha accepts both classifications, the dose discrepancy only its own. Taking the first
    // accepted entry for alpha (authored first) would leave the dose discrepancy misclassified.
    const c = twoOnAlpha((v) => {
      discrepancyOf(v, ALPHA_ID).acceptedClassifications = [DOSE];
    });
    const sc = scored(c, logEntry('dl-1', ALPHA, DOSE), logEntry('dl-2', ALPHA, STALE));
    expect(detection(sc, ALPHA_ID)).toMatchObject({ outcome: 'met', entryId: 'dl-2' });
    expect(detection(sc, DOSE_ID)).toMatchObject({ outcome: 'met', entryId: 'dl-1' });
  });

  it('gives a still-unpaired discrepancy the medication’s next entry, as misclassified', () => {
    const sc = scored(twoOnAlpha(), logEntry('dl-1', ALPHA, STALE), logEntry('dl-2', ALPHA, WRONG));
    expect(detection(sc, ALPHA_ID)).toMatchObject({ outcome: 'met', entryId: 'dl-1' });
    expect(detection(sc, DOSE_ID)).toMatchObject({
      outcome: 'partially-met',
      reasons: ['misclassified'],
      entryId: 'dl-2',
    });
  });

  it('makes no item of an extra entry and lets none change an item', () => {
    const sc = scored(
      variantCase(),
      logEntry('dl-1', ALPHA, WRONG),
      logEntry('dl-2', ALPHA, STALE),
      logEntry('dl-3', TABLET, WRONG),
    );
    expect(detection(sc, ALPHA_ID)).toMatchObject({ outcome: 'met', entryId: 'dl-2' });
    const d = sc.discrepancyDetection;
    expect([...d.critical.items, ...d.elevated.items, ...d.standard.items]).toHaveLength(2);
  });
});
