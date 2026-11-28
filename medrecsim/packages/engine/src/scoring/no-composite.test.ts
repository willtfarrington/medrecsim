// SPDX-License-Identifier: MIT
/**
 * No composite score is derivable from the public API (D-SCOR-001; D-SCOR-005 (3); EP-12b
 * acceptance). Over a spread of signed sessions the debrief names no key a composite would wear,
 * carries numbers only as group counts, simulated minutes (instants and durations), log
 * positions, attempt numbers and path positions (no weight on any item), keeps every group's
 * tally a plain count of its own items, and never counts across groups, tiers or subscores. A
 * consumer can still add counts up; what the test proves is that the engine hands out nothing to
 * weight them with and no total of its own. The debrief data (EP-12c) is walked too.
 */
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { ACTION_BANDS } from '@medrecsim/schema/reference';
import { ACTION_KINDS } from '@medrecsim/schema/vocab';
import * as engine from '../index.ts';
import { buildEvidenceIndex } from '../core/evidence-index.ts';
import type { DebriefResult } from '../session.ts';
import { arbCandidateLog, driveSession, vocabularyOf } from '../test-support/arbitraries.ts';
import {
  ALPHA,
  BETA,
  TABLET,
  actionLine,
  atT0Plus,
  completeAndSign,
  discrepancyOf,
  found,
  hintTriple,
  historyLine,
  logEntry,
  signWithStatuses,
  variantCase,
} from '../test-support/scoring.ts';
import { newSession, run } from '../test-support/session.ts';
import { tallyOf } from './tally.ts';
import { DISPLAY_TIERS, ITEM_OUTCOMES, REASON_CODES, type ScoreItem } from './types.ts';

const DENIED_WORDS = new Set([
  'score',
  'scores',
  'total',
  'totals',
  'composite',
  'overall',
  'aggregate',
  'percent',
  'percentage',
  'grade',
  'grades',
  'point',
  'points',
  'weight',
  'weights',
  'weighted',
  'sum',
  'average',
  'mean',
  'rank',
  'rating',
]);
const COUNT_KEYS = new Set(['met', 'partiallyMet', 'notMet', 'counted', 'notScored']);
/** Positions, not quantities: a path's index, an action's log position, a call's attempt. */
const POSITION_KEYS = new Set(['pathIndex', 'seq', 'attempt']);
/** A working-history line describes the pre-admission state: never after T0 (D-MED-002). */
const PRE_T0_KEYS = new Set(['asOfMinutes']);

/** `firstLowYieldAtMinutes` → first, low, yield, at, minutes; `REASON_CODES` → reason, codes. */
function words(name: string): string[] {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 0);
}

function walk(
  value: unknown,
  path: readonly string[],
  visit: (path: readonly string[], v: unknown) => void,
) {
  visit(path, value);
  if (Array.isArray(value)) value.forEach((v, i) => walk(v, [...path, String(i)], visit));
  else if (typeof value === 'object' && value !== null)
    for (const [k, v] of Object.entries(value)) walk(v, [...path, k], visit);
}

/** Signed debriefs: an empty session, a worked one on an urgent variant, and generated ones. */
function sampleDebriefs(): DebriefResult[] {
  const out: DebriefResult[] = [];
  const empty = newSession();
  signWithStatuses(empty);
  out.push(empty.getDebrief());

  // EP-12d: a required escalation with a byTime puts its minutes in the sample too.
  const urgent = variantCase((c) => {
    discrepancyOf(c, 'disc-alpha-commission').urgency = 'U3';
    discrepancyOf(c, 'disc-beta-omission').severity = 'S3';
    const pharmacy = found(c.reference.expectedEscalations[0], 'expected escalation');
    pharmacy.required = true;
    pharmacy.byTime = atT0Plus(30);
  });
  const worked = newSession(urgent);
  run(
    worked,
    { type: 'open-source', sourceId: 'src-discharge' },
    { type: 'open-source', sourceId: 'src-interview' },
    { type: 'ask', treeId: 'dlg-patient', nodeId: 'q-open' },
    ...hintTriple('hint-alpha'),
    { type: 'ask', treeId: 'dlg-patient', nodeId: 'q-stopped' },
    { type: 'open-source', sourceId: 'src-ehr-list' },
    { type: 'escalate', channelId: 'esc-pharmacy' },
    historyLine(TABLET, 'taking-as-directed', 'unverified', ['clm-interview-unresolved']),
    logEntry('dl-1', ALPHA, { type: 'commission', mechanism: 'stale-record-propagation' }),
    logEntry('dl-2', BETA, null),
    actionLine(ALPHA, 'hold', 'rat-patient-stopped'),
    actionLine(BETA, 'defer-with-plan'),
    actionLine(TABLET, 'continue'),
  );
  signWithStatuses(worked);
  out.push(worked.getDebrief());

  const c = variantCase();
  const index = buildEvidenceIndex(c.evidence, c.caseLocalUtcOffsetMinutes);
  const keys = c.reference.actionSets.rationaleMenu.map((m) => m.key);
  const vocab = vocabularyOf(
    index,
    keys,
    c.reference.hints.map((h) => h.id),
  );
  for (const candidates of fc.sample(arbCandidateLog(vocab), { numRuns: 60, seed: 12 })) {
    const s = newSession(c);
    driveSession(s, candidates);
    if (completeAndSign(s, ACTION_KINDS, keys)) out.push(s.getDebrief());
  }
  return out;
}

const debriefs = sampleDebriefs();

describe('no composite score is derivable from the public API (D-SCOR-001)', () => {
  it('samples enough signed sessions to mean something', () => {
    expect(debriefs.length).toBeGreaterThan(20);
  });

  it('names no key a composite would wear, and carries numbers only as counts, minutes and positions', () => {
    let numbers = 0;
    for (const d of debriefs) {
      walk(d, [], (path, value) => {
        const key = path[path.length - 1];
        if (key === undefined || /^\d+$/.test(key)) return;
        for (const w of words(key)) expect(DENIED_WORDS.has(w), path.join('.')).toBe(false);
        if (typeof value === 'number') {
          numbers++;
          expect(Number.isInteger(value), path.join('.')).toBe(true);
          expect(PRE_T0_KEYS.has(key) ? value <= 0 : value >= 0, path.join('.')).toBe(true);
          expect(
            COUNT_KEYS.has(key) || POSITION_KEYS.has(key) || key.endsWith('Minutes'),
            `a number at ${path.join('.')}`,
          ).toBe(true);
        }
      });
    }
    expect(numbers).toBeGreaterThan(0);
  });

  it('gives each subscore named groups of items with their own tally, and nothing above them', () => {
    for (const d of debriefs) {
      expect(Object.keys(d)).toEqual(['available', 'subscores', 'debrief']);
      if (!d.available) continue;
      for (const subscore of Object.values(d.subscores)) {
        for (const group of Object.values(subscore as Record<string, unknown>)) {
          const g = group as { items: ScoreItem[]; tally: unknown };
          expect(Object.keys(g)).toEqual(['items', 'tally']);
          expect(g.tally).toEqual(tallyOf(g.items));
        }
      }
    }
  });

  it('keeps each display tier its own tally: no detection group mixes tiers', () => {
    for (const d of debriefs) {
      if (!d.available) continue;
      for (const tier of DISPLAY_TIERS) {
        for (const item of d.subscores.discrepancyDetection[tier].items)
          expect(item.tier).toBe(tier);
      }
    }
  });

  it('labels outcomes, tiers and reasons with tokens from closed lists, never numbers', () => {
    for (const d of debriefs) {
      if (!d.available) continue;
      walk(d.subscores, [], (path, value) => {
        if (typeof value !== 'object' || value === null || !('outcome' in value)) return;
        const item = value as ScoreItem;
        expect(ITEM_OUTCOMES, path.join('.')).toContain(item.outcome);
        for (const r of item.reasons) expect(REASON_CODES).toContain(r);
        if (item.kind === 'detection') expect(DISPLAY_TIERS).toContain(item.tier);
        if (item.kind === 'action-safety') expect(ACTION_BANDS).toContain(item.band);
      });
    }
  });

  it('exports nothing named like a composite, and the session no accessor beyond the seam', () => {
    for (const name of Object.keys(engine)) {
      for (const w of words(name)) expect(DENIED_WORDS.has(w), name).toBe(false);
    }
    expect(Object.keys(newSession())).toEqual([
      'caseId',
      'getState',
      'getView',
      'getLog',
      'dispatch',
      'canSign',
      'sign',
      'getDebrief',
      'serialize',
      'subscribe',
    ]);
  });
});
