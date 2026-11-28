// SPDX-License-Identifier: MIT
/**
 * The acceptance's property tests (EP-12b), over generated sessions signed through the D-WF-004
 * gate. Each walks every item the debrief returns, so the subscores EP-12d adds fall under them
 * unchanged.
 *
 * - Hints (D-SCOR-004 (2), D-PED-001): a graduated hint changes no item, except that a find
 *   after its reveal-source grade makes that one detection item "found with support".
 * - Extra evidence (D-SCOR-004 (3)): an access appended before signature never lowers an
 *   information-seeking item.
 * - Unnecessary escalation (clinical-model §4.4, D-SCOR-005 (2)): an escalation to a channel no
 *   required escalation names, inserted anywhere, never lowers any item.
 *
 * The variant makes both discrepancies urgent (so prioritization has items), tags two
 * unnecessary channels low-yield, which is what the escalation property is about, and makes the
 * pharmacy escalation required with a deadline (EP-12d), so every item kind is in play.
 */
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { ACTION_KINDS } from '@medrecsim/schema/vocab';
import { medKeyOf, type LearnerAction } from '../core/actions.ts';
import { buildEvidenceIndex } from '../core/evidence-index.ts';
import { createSession, type Session } from '../session.ts';
import { arbAction, driveSession, vocabularyOf } from '../test-support/arbitraries.ts';
import {
  OUTCOME_RANK,
  allItems,
  atT0Plus,
  completeAndSign,
  discrepancyOf,
  hintTriple,
  logEntry,
  setYield,
  subscoresOf,
  variantCase,
} from '../test-support/scoring.ts';
import { APP_VERSION, newSession } from '../test-support/session.ts';
import type { ScoreItem, Subscores } from './types.ts';

const base = variantCase((c) => {
  discrepancyOf(c, 'disc-alpha-commission').urgency = 'U3';
  discrepancyOf(c, 'disc-beta-omission').urgency = 'U4';
  setYield(c, {
    'dialogue-node:q-stopped': 'critical',
    'artifact:art-bottle-beta': 'critical',
    'escalation-channel:esc-pcp-office': 'critical',
    'source:src-pharmacy': 'corroborating',
    'source:src-discharge': 'low-yield',
    'source:src-outpatient-note': 'low-yield',
    'escalation-channel:esc-senior': 'low-yield',
    'escalation-channel:esc-inpatient-pharmacist': 'low-yield',
  });
  const pharmacy = c.reference.expectedEscalations[0];
  if (pharmacy !== undefined) {
    pharmacy.required = true;
    // EP-12d: a deadline, so a required escalation's timeliness is under the properties too.
    pharmacy.byTime = atT0Plus(30);
  }
});
const index = buildEvidenceIndex(base.evidence, base.caseLocalUtcOffsetMinutes);
const rationaleKeys = base.reference.actionSets.rationaleMenu.map((m) => m.key);
const hintIds = base.reference.hints.map((h) => h.id);
const vocab = vocabularyOf(index, rationaleKeys, hintIds);
const required = new Set(
  base.reference.expectedEscalations.filter((x) => x.required).map((x) => x.channelId),
);
const unnecessary = index.channelOrder.filter((ch) => !required.has(ch));

/** Generated candidate logs, longer than the determinism tests' (more reveals and entries). */
const arbLog = fc.array(arbAction(vocab), { maxLength: 60, size: 'medium' });

const arbFixes = fc.record({
  kinds: fc.array(fc.constantFrom(...ACTION_KINDS), { minLength: 1, maxLength: 3 }),
  rationales: fc.array(fc.constantFrom(...rationaleKeys), { minLength: 1, maxLength: 3 }),
});
type Fixes = { kinds: readonly (typeof ACTION_KINDS)[number][]; rationales: readonly string[] };

/** A generated session completed and signed, or null when the gate still refuses. */
function signedSession(candidates: readonly LearnerAction[], fixes: Fixes): Session | null {
  const s = newSession(base);
  driveSession(s, candidates);
  return completeAndSign(s, fixes.kinds, fixes.rationales) ? s : null;
}

/** The same log with `extra` spliced in at `at`; null when it no longer replays and signs. */
function replayed(log: readonly LearnerAction[], at: number, extra: readonly LearnerAction[]) {
  const spliced = [...log.slice(0, at), ...extra, ...log.slice(at)];
  try {
    return createSession({ case: base, appVersion: APP_VERSION, log: spliced });
  } catch {
    return null;
  }
}

/** Same items, none lower (not met < partially met < met; not-scored stays not-scored). */
function expectNoneLower(before: readonly ScoreItem[], after: readonly ScoreItem[]): number {
  expect(after.map((i) => i.id)).toEqual(before.map((i) => i.id));
  let raised = 0;
  after.forEach((item, k) => {
    const was = before[k] as ScoreItem;
    if (was.outcome === 'not-scored') {
      expect(item.outcome, item.id).toBe('not-scored');
      return;
    }
    expect(OUTCOME_RANK[item.outcome], item.id).toBeGreaterThanOrEqual(OUTCOME_RANK[was.outcome]);
    if (OUTCOME_RANK[item.outcome] > OUTCOME_RANK[was.outcome]) raised++;
  });
  return raised;
}

function informationSeekingItems(sc: Subscores): ScoreItem[] {
  const g = sc.informationSeeking;
  return [...g.coverage.items, ...g.sufficiency.items, ...g.prioritization.items];
}

/** A detection item as it would read without the support its reveal-source hint gave. */
function withoutSupport(item: ScoreItem): ScoreItem {
  const reasons = item.reasons.filter((r) => r !== 'found-with-support');
  return reasons.length === 0
    ? { ...item, outcome: 'met', reasons: ['logged-accepted-classification'] }
    : { ...item, outcome: 'partially-met', reasons };
}

describe('hints are never score-subtracting (D-SCOR-004 (2), D-PED-001)', () => {
  it('a graduated hint changes no item but a find after its reveal-source grade (300 sessions)', () => {
    let supported = 0;
    let unchanged = 0;
    fc.assert(
      fc.property(
        arbLog,
        arbFixes,
        fc.constantFrom(...hintIds),
        fc.boolean(),
        fc.nat(),
        fc.nat(),
        (candidates, fixes, hintId, accepted, findSeed, hintSeed) => {
          // Every session logs the hint's target at a random place (classified as it accepts, or
          // not), among generated actions; the hint grades then go anywhere before signature.
          const targetId = base.reference.hints.find((h) => h.id === hintId)?.targetDiscrepancyId;
          const target = discrepancyOf(base, String(targetId));
          const find = logEntry(
            'dl-find',
            String(medKeyOf(target.involves)),
            accepted ? { type: target.type, mechanism: target.mechanism } : null,
          );
          const plain = candidates.filter((x) => x.type !== 'request-hint');
          const at = findSeed % (plain.length + 1);
          const a = signedSession([...plain.slice(0, at), find, ...plain.slice(at)], fixes);
          if (a === null) return;
          const log = a.getLog();
          const b = replayed(log, hintSeed % log.length, hintTriple(hintId));
          expect(b).not.toBeNull();
          if (b === null) return;
          const before = allItems(subscoresOf(a));
          const after = allItems(subscoresOf(b));
          expect(after.map((i) => i.id)).toEqual(before.map((i) => i.id));
          after.forEach((item, k) => {
            if (item.reasons.includes('found-with-support')) {
              supported++;
              expect(item.id).toBe(`detection/${target.id}`);
              expect(withoutSupport(item)).toEqual(before[k]);
            } else {
              if (item.kind === 'detection' && item.discrepancyId === target.id) unchanged++;
              expect(item).toEqual(before[k]);
            }
          });
        },
      ),
      { numRuns: 300 },
    );
    expect(supported).toBeGreaterThan(50);
    expect(unchanged).toBeGreaterThan(50);
  });
});

describe('thoroughness is never penalized (D-SCOR-004 (3))', () => {
  const arbExtra: fc.Arbitrary<LearnerAction> = fc.oneof(
    fc
      .constantFrom(...vocab.sources)
      .map((sourceId): LearnerAction => ({ type: 'open-source', sourceId })),
    fc.constantFrom(...vocab.nodes).map((n): LearnerAction => ({ type: 'ask', ...n })),
    fc
      .constantFrom(...vocab.artifacts)
      .map((artifactId): LearnerAction => ({ type: 'examine-artifact', artifactId })),
    fc
      .constantFrom(...vocab.channels)
      .map((channelId): LearnerAction => ({ type: 'escalate', channelId })),
    fc
      .constantFrom(...vocab.channels)
      .map((channelId): LearnerAction => ({ type: 'await-escalation', channelId })),
  );

  it('an access appended before signature never lowers an information-seeking item (300 sessions)', () => {
    let compared = 0;
    let raised = 0;
    fc.assert(
      fc.property(arbLog, arbFixes, arbExtra, (candidates, fixes, extra) => {
        const a = signedSession(candidates, fixes);
        if (a === null) return;
        const log = a.getLog();
        // Refused (already open, locked, nothing pending) or the gate now wants a status for a
        // medication the access revealed: no comparison to make.
        const b = replayed(log, log.length - 1, [extra]);
        if (b === null) return;
        compared++;
        raised += expectNoneLower(
          informationSeekingItems(subscoresOf(a)),
          informationSeekingItems(subscoresOf(b)),
        );
      }),
      { numRuns: 300 },
    );
    // About a quarter of the appends replay (2026-11-27: 71–84 of 300, 27–34 raising an item).
    expect(compared).toBeGreaterThan(40);
    expect(raised).toBeGreaterThan(5);
  });
});

describe('unnecessary escalation is never penalized (§4.4, D-SCOR-005 (2))', () => {
  it('an escalation no required escalation names, inserted anywhere, never lowers any item (300 sessions)', () => {
    let compared = 0;
    let answered = 0;
    fc.assert(
      fc.property(
        arbLog,
        arbFixes,
        fc.constantFrom(...unnecessary),
        fc.nat(),
        (candidates, fixes, channelId, seed) => {
          const touches = (x: LearnerAction) =>
            ((x.type === 'escalate' || x.type === 'await-escalation') &&
              x.channelId === channelId) ||
            (x.type === 'discrepancy/set' &&
              x.entry.resolution.kind === 'escalated' &&
              x.entry.resolution.channelId === channelId);
          const a = signedSession(
            candidates.filter((x) => !touches(x)),
            fixes,
          );
          if (a === null) return;
          const log = a.getLog();
          const b = replayed(log, seed % log.length, [{ type: 'escalate', channelId }]);
          expect(b).not.toBeNull();
          if (b === null) return;
          compared++;
          if (
            b
              .getState()
              .escalations.some((e) => e.answeredAtMinutes !== null && e.channelId === channelId)
          )
            answered++;
          expectNoneLower(allItems(subscoresOf(a)), allItems(subscoresOf(b)));
        },
      ),
      { numRuns: 300 },
    );
    // Every insertion replays; the call is answered before signature in some (39–55 of 300 on
    // 2026-11-27). Counting an answer as a low-yield read fails this test (checked by mutation).
    expect(compared).toBeGreaterThan(250);
    expect(answered).toBeGreaterThan(10);
  });
});
