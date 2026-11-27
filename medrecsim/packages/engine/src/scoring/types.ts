// SPDX-License-Identifier: MIT
/**
 * The subscore result (D-SCOR-001; the owner's readings D-SCOR-004 and D-SCOR-005; EP-12b).
 *
 * Every subscore is a set of named groups, and every group is a per-item tally: each item met,
 * partially met or not met, shown as x-of-y with the item's rationale. An item whose authored
 * subject is a discussion item (D-RISK-004), or that has nothing authored to judge it by, is
 * listed as `not-scored` and never counted. There is no composite number anywhere — no score,
 * no weight, no count across groups, display tiers or subscores (D-SCOR-005 (3)): the only
 * numbers are a group's counts, simulated minutes and a path's position. The rationale is
 * reason codes the score UI words (EP-18), ids and authored text; the engine writes no clinical
 * prose of its own (D-SCOR-003).
 *
 * EP-12b builds information seeking and discrepancy detection; EP-12d adds action safety,
 * uncertainty & escalation and documentation quality in the same shape.
 */
import type { Detectability, Severity, Urgency } from '@medrecsim/schema/vocab';

export const ITEM_OUTCOMES = ['met', 'partially-met', 'not-met', 'not-scored'] as const;
export type ItemOutcome = (typeof ITEM_OUTCOMES)[number];

/** Detection display tiers (D-SCOR-004 (1)): labels, never weights. */
export const DISPLAY_TIERS = ['critical', 'elevated', 'standard'] as const;
export type DisplayTier = (typeof DISPLAY_TIERS)[number];

/** Why an item resolved as it did. */
export const REASON_CODES = [
  // Any item: its authored subject is frozen as a discussion item (D-RISK-004).
  'discussion-item',
  // Coverage.
  'accessed',
  'not-accessed',
  // Sufficiency.
  'path-complete',
  'path-begun',
  'no-path-begun',
  // Prioritization (D-SCOR-005 (1)–(2)).
  'critical-before-low-yield',
  'critical-after-low-yield',
  'critical-not-accessed',
  'no-critical-unit-authored',
  // Detection (D-SCOR-004 (1)–(2)).
  'logged-accepted-classification',
  'misclassified',
  'unclassified',
  'found-with-support',
  'not-logged',
  'not-loggable',
] as const;
export type ReasonCode = (typeof REASON_CODES)[number];

/** A group's items counted by outcome; `not-scored` items are listed and never counted. */
export interface Tally {
  readonly met: number;
  readonly partiallyMet: number;
  readonly notMet: number;
  /** The y of "x of y": the items counted (met, partially met or not met). */
  readonly counted: number;
  readonly notScored: number;
}

export interface ItemGroup<I> {
  readonly items: readonly I[];
  readonly tally: Tally;
}

interface ItemCommon {
  /** Unique within the debrief and stable across replays, e.g. `detection/disc-x`. */
  readonly id: string;
  readonly outcome: ItemOutcome;
  /** Why the item resolved as it did: codes for the score UI to word, never prose. */
  readonly reasons: readonly ReasonCode[];
  /** The authored freeze note of a discussion item (D-RISK-004); null otherwise. */
  readonly freezeNoteText: string | null;
}

/** Information seeking, coverage: one item per critical-tagged evidence unit. */
export interface CoverageItem extends ItemCommon {
  readonly kind: 'coverage';
  /** The evidence unit as the reference layer names it (`kind:id`). */
  readonly ref: string;
  readonly accessedAtMinutes: number | null;
}

/** One detectability path and the units of it the learner accessed before signature. */
export interface PathProgress {
  readonly detectability: Detectability;
  readonly requires: readonly string[];
  readonly accessed: readonly string[];
}

/** Information seeking, sufficiency: one item per authored discrepancy. */
export interface SufficiencyItem extends ItemCommon {
  readonly kind: 'sufficiency';
  readonly discrepancyId: string;
  readonly title: string;
  readonly paths: readonly PathProgress[];
}

/** Information seeking, prioritization: one item per U3/U4 discrepancy (D-SCOR-005 (1)). */
export interface PrioritizationItem extends ItemCommon {
  readonly kind: 'prioritization';
  readonly discrepancyId: string;
  readonly title: string;
  readonly urgency: Urgency;
  /** The path whose critical units were all reached first (its index); null when none was. */
  readonly pathIndex: number | null;
  /** When the last critical unit of that path was accessed. */
  readonly criticalReachedAtMinutes: number | null;
  /** The learner's first own read of a low-yield unit (D-SCOR-005 (2)); null when none. */
  readonly firstLowYieldAtMinutes: number | null;
}

/** Discrepancy detection: one item per authored discrepancy, labelled with its tier. */
export interface DetectionItem extends ItemCommon {
  readonly kind: 'detection';
  readonly discrepancyId: string;
  readonly title: string;
  readonly tier: DisplayTier;
  readonly urgency: Urgency;
  readonly severity: Severity;
  /** The learner's discrepancy-log entry that stands for this discrepancy at signature. */
  readonly entryId: string | null;
}

export type ScoreItem = CoverageItem | SufficiencyItem | PrioritizationItem | DetectionItem;

/** D-SCOR-004 (3): three tallies, never summed. */
export interface InformationSeeking {
  readonly coverage: ItemGroup<CoverageItem>;
  readonly sufficiency: ItemGroup<SufficiencyItem>;
  readonly prioritization: ItemGroup<PrioritizationItem>;
}

/** One tally per display tier; no count across tiers (D-SCOR-005 (3)). */
export interface DiscrepancyDetection {
  readonly critical: ItemGroup<DetectionItem>;
  readonly elevated: ItemGroup<DetectionItem>;
  readonly standard: ItemGroup<DetectionItem>;
}

/** The subscores at signature (D-SCOR-001). EP-12d adds the remaining three. */
export interface Subscores {
  readonly informationSeeking: InformationSeeking;
  readonly discrepancyDetection: DiscrepancyDetection;
}
