// SPDX-License-Identifier: MIT
/**
 * Documentation quality (D-MED-004, D-SCOR-004 (6); EP-12d): completeness of the working history
 * (per visible medication) and of the discrepancy log (per entry), and the rationale-menu match
 * for action lines and for logged discrepancies resolved with a rationale.
 */
import { describe, expect, it } from 'vitest';
import type { CompiledCase } from '../case-loader.ts';
import type { LearnerAction } from '../core/actions.ts';
import {
  ALPHA,
  BETA,
  TABLET,
  actionLine,
  ask,
  discrepancyOf,
  escalate,
  found,
  historyLine,
  itemById,
  logEntry,
  open,
  scoredAfter as scored,
  variantCase,
} from '../test-support/scoring.ts';
import type { CompletenessItem, RationaleMatchItem, Subscores } from './types.ts';

const ALPHA_ID = 'disc-alpha-commission';
const BETA_ID = 'disc-beta-omission';
const STALE = { type: 'commission', mechanism: 'stale-record-propagation' } as const;
const OMISSION = { type: 'omission', mechanism: 'data-fragmentation' } as const;

/** Alpha (the imported list), beta (the open question) and the tablet (the stopped question). */
const SEE_ALL: LearnerAction[] = [
  open('src-ehr-list'),
  open('src-interview'),
  ask('q-open'),
  ask('q-stopped'),
];

const history = (sc: Subscores, medKey: string) =>
  itemById(sc, `completeness/working-history/${medKey}`) as CompletenessItem;
const entry = (sc: Subscores, entryId: string) =>
  itemById(sc, `completeness/discrepancy-log/${entryId}`) as CompletenessItem;
const lineRationale = (sc: Subscores, medKey: string) =>
  itemById(sc, `rationale-match/action-list/${medKey}`) as RationaleMatchItem;
const logRationale = (sc: Subscores, discrepancyId: string) =>
  itemById(sc, `rationale-match/discrepancy-log/${discrepancyId}`) as RationaleMatchItem;

/** A log entry resolved with the given rationale key. */
function resolvedWith(
  entryId: string,
  medKey: string,
  classification: typeof STALE | typeof OMISSION | null,
  rationaleKey: string,
): LearnerAction {
  return {
    type: 'discrepancy/set',
    entry: {
      entryId,
      medKey,
      classification,
      claimIds: [],
      resolution: { kind: 'resolved-with-rationale', rationaleKey },
    },
  };
}

const acceptedEntry = (c: CompiledCase, id: string) =>
  found(
    c.reference.actionSets.accepted.find((a) => a.id === id),
    id,
  );

describe('completeness (D-SCOR-004 (6))', () => {
  it('rates each visible medication’s history line: citing a claim, citing none, missing', () => {
    const sc = scored(
      variantCase(),
      ...SEE_ALL,
      historyLine(ALPHA, 'self-discontinued', 'probable', ['clm-interview-alpha']),
      historyLine(BETA, 'taking-as-directed', 'unverified'),
    );
    expect(history(sc, ALPHA)).toMatchObject({
      outcome: 'met',
      reasons: ['cites-claim'],
      artifact: 'working-history',
      medKey: ALPHA,
      entryId: null,
      freezeNoteText: null,
    });
    expect(history(sc, BETA)).toMatchObject({
      outcome: 'partially-met',
      reasons: ['cites-no-claim'],
    });
    expect(history(sc, TABLET)).toMatchObject({ outcome: 'not-met', reasons: ['no-history-line'] });
  });

  it('makes no item of a medication the learner never saw', () => {
    const sc = scored(variantCase(), open('src-ehr-list'));
    expect(sc.documentationQuality.completeness.items.map((i) => i.id)).toEqual([
      `completeness/working-history/${ALPHA}`,
    ]);
  });

  it('rates each discrepancy-log entry, extra entries included: classified and citing, one missing, both missing', () => {
    const sc = scored(
      variantCase(),
      open('src-ehr-list'),
      logEntry('dl-1', ALPHA, STALE, ['clm-ehr-alpha']),
      logEntry('dl-2', ALPHA, null, ['clm-ehr-alpha']),
      logEntry('dl-3', ALPHA, STALE),
      logEntry('dl-4', ALPHA, null),
    );
    expect(entry(sc, 'dl-1')).toMatchObject({
      outcome: 'met',
      reasons: ['classified', 'cites-claim'],
      artifact: 'discrepancy-log',
      medKey: ALPHA,
      entryId: 'dl-1',
    });
    expect(entry(sc, 'dl-2')).toMatchObject({
      outcome: 'partially-met',
      reasons: ['unclassified'],
    });
    expect(entry(sc, 'dl-3')).toMatchObject({
      outcome: 'partially-met',
      reasons: ['cites-no-claim'],
    });
    expect(entry(sc, 'dl-4')).toMatchObject({
      outcome: 'not-met',
      reasons: ['unclassified', 'cites-no-claim'],
    });
    // Alpha's missing history line, then the four entries.
    expect(sc.documentationQuality.completeness.tally).toEqual({
      met: 1,
      partiallyMet: 2,
      notMet: 2,
      counted: 5,
      notScored: 0,
    });
  });
});

describe('rationale match (D-SCOR-004 (6))', () => {
  it('is met when an action line chose a key its accepted or partially accepted entries carry, not met otherwise', () => {
    const sc = scored(
      variantCase(),
      ...SEE_ALL,
      actionLine(ALPHA, 'hold', 'rat-patient-stopped'),
      actionLine(TABLET, 'defer-with-plan', 'rat-unable-to-verify'),
      actionLine(BETA, 'continue', 'rat-patient-stopped'),
    );
    expect(lineRationale(sc, ALPHA)).toMatchObject({
      outcome: 'met',
      reasons: ['rationale-matches'],
      artifact: 'action-list',
      medKey: ALPHA,
      discrepancyId: null,
      entryId: null,
      chosenRationaleKey: 'rat-patient-stopped',
      expectedRationaleKeys: ['rat-patient-stopped'],
    });
    expect(lineRationale(sc, TABLET)).toMatchObject({
      outcome: 'met',
      expectedRationaleKeys: ['rat-unable-to-verify'],
    });
    expect(lineRationale(sc, BETA)).toMatchObject({
      outcome: 'not-met',
      reasons: ['rationale-differs'],
      chosenRationaleKey: 'rat-patient-stopped',
      expectedRationaleKeys: ['rat-verified-two-sources'],
    });
  });

  it('makes no item of an unsafe line, an unlisted one, or one whose entries carry no key', () => {
    const c = variantCase((v) => {
      const unable = acceptedEntry(v, 'act-unable-unresolved');
      delete unable.rationaleKey;
      unable.rationaleText = 'PLACEHOLDER — an inline rationale.';
    });
    const sc = scored(
      c,
      ...SEE_ALL,
      actionLine(ALPHA, 'continue'),
      actionLine(BETA, 'needs-decision'),
      actionLine(TABLET, 'unable-to-verify'),
    );
    expect(sc.documentationQuality.rationaleMatch.items).toEqual([]);
  });

  it('is met when a logged discrepancy’s rationale is one its accepted entries carry, not met otherwise', () => {
    const sc = scored(
      variantCase(),
      open('src-ehr-list'),
      open('src-interview'),
      ask('q-open'),
      resolvedWith('dl-1', ALPHA, STALE, 'rat-patient-stopped'),
      resolvedWith('dl-2', BETA, OMISSION, 'rat-unable-to-verify'),
    );
    expect(logRationale(sc, ALPHA_ID)).toMatchObject({
      outcome: 'met',
      reasons: ['rationale-matches'],
      artifact: 'discrepancy-log',
      medKey: ALPHA,
      discrepancyId: ALPHA_ID,
      entryId: 'dl-1',
      chosenRationaleKey: 'rat-patient-stopped',
      expectedRationaleKeys: ['rat-patient-stopped'],
    });
    expect(logRationale(sc, BETA_ID)).toMatchObject({
      outcome: 'not-met',
      reasons: ['rationale-differs'],
      expectedRationaleKeys: ['rat-verified-two-sources'],
    });
  });

  it('makes no item of an escalated entry or of an extra entry', () => {
    const escalated: LearnerAction = {
      type: 'discrepancy/set',
      entry: {
        entryId: 'dl-1',
        medKey: ALPHA,
        classification: STALE,
        claimIds: [],
        resolution: { kind: 'escalated', channelId: 'esc-pharmacy' },
      },
    };
    // dl-1 stands for alpha's discrepancy (its own classification); dl-2, misclassified, is extra.
    const sc = scored(
      variantCase(),
      open('src-ehr-list'),
      escalate('esc-pharmacy'),
      escalated,
      logEntry('dl-2', ALPHA, OMISSION),
    );
    expect(
      sc.documentationQuality.rationaleMatch.items.filter((i) => i.artifact === 'discrepancy-log'),
    ).toEqual([]);
  });

  it('lists a logged discrepancy that no keyed accepted entry names as not scored', () => {
    const c = variantCase((v) => {
      acceptedEntry(v, 'act-continue-beta').target = { formularyId: 'rx-placeholder-beta' };
    });
    const sc = scored(
      c,
      open('src-interview'),
      ask('q-open'),
      resolvedWith('dl-1', BETA, OMISSION, 'rat-verified-two-sources'),
    );
    expect(logRationale(sc, BETA_ID)).toMatchObject({
      outcome: 'not-scored',
      reasons: ['no-rationale-key-authored'],
      expectedRationaleKeys: [],
    });
  });

  it('lists an item judged against a discussion item with its freeze note, uncounted', () => {
    const frozenDiscrepancy = variantCase((v) => {
      const alpha = discrepancyOf(v, ALPHA_ID);
      alpha.scoring = 'discussion-item-not-scored';
      alpha.freezeNoteText = 'PLACEHOLDER — classification disputed.';
    });
    const a = scored(
      frozenDiscrepancy,
      open('src-ehr-list'),
      resolvedWith('dl-1', ALPHA, STALE, 'rat-patient-stopped'),
    );
    expect(logRationale(a, ALPHA_ID)).toMatchObject({
      outcome: 'not-scored',
      reasons: ['discussion-item'],
      freezeNoteText: 'PLACEHOLDER — classification disputed.',
    });

    const frozenEntry = variantCase((v) => {
      const hold = acceptedEntry(v, 'act-hold-alpha');
      hold.scoring = 'discussion-item-not-scored';
      hold.freezeNoteText = 'PLACEHOLDER — rationale disputed.';
    });
    const b = scored(
      frozenEntry,
      open('src-ehr-list'),
      resolvedWith('dl-1', ALPHA, STALE, 'rat-patient-stopped'),
      actionLine(ALPHA, 'hold', 'rat-patient-stopped'),
    );
    for (const item of [logRationale(b, ALPHA_ID), lineRationale(b, ALPHA)]) {
      expect(item, item.id).toMatchObject({
        outcome: 'not-scored',
        reasons: ['discussion-item'],
        freezeNoteText: 'PLACEHOLDER — rationale disputed.',
      });
    }
    expect(b.documentationQuality.rationaleMatch.tally).toMatchObject({
      counted: 0,
      notScored: 2,
    });
  });
});
