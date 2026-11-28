// SPDX-License-Identifier: MIT
/**
 * Information seeking & prioritization (clinical-model §4.1; D-SCOR-004 (3), D-SCOR-005 (1)–(2);
 * EP-12b). Three tallies, never summed:
 *
 * - **coverage** — one item per critical-tagged evidence unit: met when accessed before
 *   signature, otherwise not met;
 * - **sufficiency** — one item per discrepancy: met when every unit of one of its detectability
 *   paths was accessed, partially met when a path was begun but none completed, not met
 *   otherwise;
 * - **prioritization** — one item per U3/U4 discrepancy: met when every critical-tagged unit on
 *   one of its paths was accessed no later than the learner's first own read of a low-yield unit
 *   (same minute counts as before), partially met when one path's critical units were all
 *   accessed but only after it, not met when no path's were. A path without a critical unit does
 *   not count; a discrepancy with none on any path is listed and not counted.
 *
 * Thoroughness is never penalized: more access can only complete paths and reach critical units,
 * and a low-yield read appended after them moves nothing (the "extra evidence" property).
 * A discrepancy frozen as a discussion item (D-RISK-004) is listed and not counted.
 */
import type { Discrepancy, ReferenceDocument } from '@medrecsim/schema/reference';
import type { YieldTag } from '@medrecsim/schema/vocab';
import type { EvidenceAccess } from './access.ts';
import { groupOf } from './tally.ts';
import type {
  CoverageItem,
  InformationSeeking,
  ItemOutcome,
  PathProgress,
  PrioritizationItem,
  ReasonCode,
  SufficiencyItem,
} from './types.ts';

export function isDiscussionItem(d: { readonly scoring?: string | undefined }): boolean {
  return d.scoring === 'discussion-item-not-scored';
}

/** The verdict, or the discussion-item listing when the subject is frozen (D-RISK-004). */
export function frozenOr(
  d: Discrepancy,
  outcome: ItemOutcome,
  reasons: readonly ReasonCode[],
): { outcome: ItemOutcome; reasons: readonly ReasonCode[]; freezeNoteText: string | null } {
  if (isDiscussionItem(d))
    return {
      outcome: 'not-scored',
      reasons: ['discussion-item'],
      freezeNoteText: d.freezeNoteText ?? null,
    };
  return { outcome, reasons, freezeNoteText: null };
}

/** Yield tags by ref; a ref tagged twice keeps its first tag (EP-20 lints the duplicate). */
function yieldTags(reference: ReferenceDocument): Map<string, YieldTag> {
  const tags = new Map<string, YieldTag>();
  for (const y of reference.evidenceYield ?? []) if (!tags.has(y.ref)) tags.set(y.ref, y.yield);
  return tags;
}

function coverageItems(tags: Map<string, YieldTag>, access: EvidenceAccess): CoverageItem[] {
  const items: CoverageItem[] = [];
  for (const [ref, tag] of tags) {
    if (tag !== 'critical') continue;
    const at = access.accessedAt(ref);
    items.push({
      kind: 'coverage',
      id: `coverage/${ref}`,
      ref,
      accessedAtMinutes: at,
      outcome: at === null ? 'not-met' : 'met',
      reasons: [at === null ? 'not-accessed' : 'accessed'],
      freezeNoteText: null,
    });
  }
  return items;
}

/** Each detectability path with the units of it accessed before signature. */
export function pathProgress(d: Discrepancy, access: EvidenceAccess): PathProgress[] {
  return d.detectabilityPaths.map((p) => ({
    detectability: p.detectability,
    requires: [...p.requires],
    accessed: p.requires.filter((ref) => access.accessedAt(ref) !== null),
  }));
}

function sufficiencyItem(d: Discrepancy, access: EvidenceAccess): SufficiencyItem {
  const paths = pathProgress(d, access);
  const complete = paths.some((p) => p.accessed.length === p.requires.length);
  const begun = paths.some((p) => p.accessed.length > 0);
  const verdict = complete
    ? frozenOr(d, 'met', ['path-complete'])
    : begun
      ? frozenOr(d, 'partially-met', ['path-begun'])
      : frozenOr(d, 'not-met', ['no-path-begun']);
  return {
    kind: 'sufficiency',
    id: `sufficiency/${d.id}`,
    discrepancyId: d.id,
    title: d.title,
    paths,
    ...verdict,
  };
}

function prioritizationItem(
  d: Discrepancy,
  tags: Map<string, YieldTag>,
  access: EvidenceAccess,
  firstLowYield: number | null,
): PrioritizationItem {
  // The paths that carry a critical unit, and the earliest minute one had all of them accessed.
  let anyCritical = false;
  let reached: { pathIndex: number; at: number } | null = null;
  for (const [pathIndex, p] of d.detectabilityPaths.entries()) {
    const critical = p.requires.filter((ref) => tags.get(ref) === 'critical');
    if (critical.length === 0) continue;
    anyCritical = true;
    const times = critical.map((ref) => access.accessedAt(ref));
    if (times.some((t) => t === null)) continue;
    const at = Math.max(...(times as number[]));
    if (reached === null || at < reached.at) reached = { pathIndex, at };
  }
  const verdict = !anyCritical
    ? frozenOr(d, 'not-scored', ['no-critical-unit-authored'])
    : reached === null
      ? frozenOr(d, 'not-met', ['critical-not-accessed'])
      : firstLowYield === null || reached.at <= firstLowYield
        ? frozenOr(d, 'met', ['critical-before-low-yield'])
        : frozenOr(d, 'partially-met', ['critical-after-low-yield']);
  return {
    kind: 'prioritization',
    id: `prioritization/${d.id}`,
    discrepancyId: d.id,
    title: d.title,
    urgency: d.urgency,
    pathIndex: reached === null ? null : reached.pathIndex,
    criticalReachedAtMinutes: reached === null ? null : reached.at,
    firstLowYieldAtMinutes: firstLowYield,
    ...verdict,
  };
}

export function scoreInformationSeeking(
  reference: ReferenceDocument,
  access: EvidenceAccess,
): InformationSeeking {
  const tags = yieldTags(reference);
  let firstLowYield: number | null = null;
  for (const [ref, tag] of tags) {
    if (tag !== 'low-yield') continue;
    const at = access.readAt(ref);
    if (at !== null && (firstLowYield === null || at < firstLowYield)) firstLowYield = at;
  }
  const urgent = reference.discrepancies.filter((d) => d.urgency === 'U3' || d.urgency === 'U4');
  return {
    coverage: groupOf(coverageItems(tags, access)),
    sufficiency: groupOf(reference.discrepancies.map((d) => sufficiencyItem(d, access))),
    prioritization: groupOf(urgent.map((d) => prioritizationItem(d, tags, access, firstLowYield))),
  };
}
