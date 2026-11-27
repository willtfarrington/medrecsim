// SPDX-License-Identifier: MIT
/**
 * Discrepancy detection (clinical-model §4.2; D-SCOR-004 (1)–(2), D-SCOR-005 (3); EP-12b). One
 * item per authored discrepancy, labelled with its display tier and grouped by it, with no count
 * across tiers:
 *
 * - **met** — logged at signature with a classification the discrepancy accepts;
 * - **partially met** — logged but misclassified or unclassified, or first logged after a
 *   reveal-source hint for it ("found with support"); every other hint use changes nothing;
 * - **not met** — no log entry stands for it at signature.
 *
 * The tier is the higher of the two axes: `critical` if urgency U4 or severity S3–S4, `elevated`
 * if U3 or S2, otherwise `standard`. A discrepancy frozen as a discussion item (D-RISK-004), or
 * one that names no medication and so cannot be logged yet, is listed and not counted.
 */
import type { ReferenceDocument } from '@medrecsim/schema/reference';
import type { Severity, Urgency } from '@medrecsim/schema/vocab';
import type { HintRecord } from '../core/state.ts';
import { frozenOr } from './information-seeking.ts';
import type { DiscrepancyMatch } from './matching.ts';
import { groupOf } from './tally.ts';
import type {
  DetectionItem,
  DiscrepancyDetection,
  DisplayTier,
  ItemOutcome,
  ReasonCode,
} from './types.ts';

export function displayTier(urgency: Urgency, severity: Severity): DisplayTier {
  if (urgency === 'U4' || severity === 'S3' || severity === 'S4') return 'critical';
  if (urgency === 'U3' || severity === 'S2') return 'elevated';
  return 'standard';
}

/** The earliest reveal-source hint per target discrepancy, as a log position. */
function revealSourceSeqs(
  reference: ReferenceDocument,
  hints: readonly HintRecord[],
): Map<string, number> {
  const targetOf = new Map(reference.hints.map((h) => [h.id, h.targetDiscrepancyId] as const));
  const seqs = new Map<string, number>();
  for (const h of hints) {
    if (h.tier !== 'reveal-source') continue;
    const target = targetOf.get(h.hintId);
    if (target === undefined) continue;
    const before = seqs.get(target);
    if (before === undefined || h.seq < before) seqs.set(target, h.seq);
  }
  return seqs;
}

function verdictOf(
  m: DiscrepancyMatch,
  revealSeq: number | undefined,
): { outcome: ItemOutcome; reasons: readonly ReasonCode[] } {
  if (m.medKey === null) return { outcome: 'not-scored', reasons: ['not-loggable'] };
  if (m.entry === null) return { outcome: 'not-met', reasons: ['not-logged'] };
  const shortfalls: ReasonCode[] = [];
  if (m.entry.classification === null) shortfalls.push('unclassified');
  else if (!m.accepted) shortfalls.push('misclassified');
  if (revealSeq !== undefined && m.foundAtSeq !== null && revealSeq < m.foundAtSeq)
    shortfalls.push('found-with-support');
  return shortfalls.length === 0
    ? { outcome: 'met', reasons: ['logged-accepted-classification'] }
    : { outcome: 'partially-met', reasons: shortfalls };
}

export function scoreDetection(
  reference: ReferenceDocument,
  matches: readonly DiscrepancyMatch[],
  hints: readonly HintRecord[],
): DiscrepancyDetection {
  const reveals = revealSourceSeqs(reference, hints);
  const items = matches.map((m): DetectionItem => {
    const d = m.discrepancy;
    const v = verdictOf(m, reveals.get(d.id));
    return {
      kind: 'detection',
      id: `detection/${d.id}`,
      discrepancyId: d.id,
      title: d.title,
      tier: displayTier(d.urgency, d.severity),
      urgency: d.urgency,
      severity: d.severity,
      entryId: m.entry === null ? null : m.entry.entryId,
      ...frozenOr(d, v.outcome, v.reasons),
    };
  });
  const inTier = (tier: DisplayTier) => groupOf(items.filter((i) => i.tier === tier));
  return {
    critical: inTier('critical'),
    elevated: inTier('elevated'),
    standard: inTier('standard'),
  };
}
