// SPDX-License-Identifier: MIT
/**
 * The subscore result (D-SCOR-001; the owner's readings D-SCOR-004, D-SCOR-005 and D-SCOR-006;
 * EP-12b, EP-12d).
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
 * EP-12b built information seeking and discrepancy detection; EP-12d added action safety,
 * uncertainty & escalation and documentation quality in the same shape.
 */
import type { ActionSets } from '@medrecsim/schema/reference';
import type { ActionKind, Detectability, Severity, Urgency } from '@medrecsim/schema/vocab';
import type { Confidence, MedKey } from '../core/actions.ts';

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
  // Action safety (D-SCOR-004 (4)): the band, how it was reached.
  'accepted-action',
  'partially-accepted-action',
  'unsafe-action',
  'default-band',
  'conflicting-bands',
  // Required escalations (D-SCOR-004 (5)).
  'initiated',
  'initiated-late',
  'never-initiated',
  // False certainty (D-SCOR-006); `no-history-line` also marks a completeness miss.
  'uncertainty-kept',
  'marked-verified',
  'no-history-line',
  // Resolvable discrepancies (D-SCOR-004 (5)).
  'logged-not-deferred',
  'deferred-resolvable',
  // Completeness (D-SCOR-004 (6)), with `unclassified` above.
  'classified',
  'cites-claim',
  'cites-no-claim',
  // Rationale match (D-SCOR-004 (6)).
  'rationale-matches',
  'rationale-differs',
  'no-rationale-key-authored',
] as const;
export type ReasonCode = (typeof REASON_CODES)[number];

/** The authored action-set band an admission action falls in (D-SCOR-002). */
export type ActionBand = ActionSets['defaultBandForUnlisted'];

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

/** Action safety: one item per admission-action line at signature (D-SCOR-004 (4)). */
export interface ActionSafetyItem extends ItemCommon {
  readonly kind: 'action-safety';
  readonly medKey: MedKey;
  readonly action: ActionKind;
  readonly band: ActionBand;
  /**
   * The authored entries of that band listing the line's (medication, action), in authored
   * order; empty when the case's default band classified it.
   */
  readonly actionEntryIds: readonly string[];
  /** The partially accepted entries' authored shortfalls, in the same order; empty otherwise. */
  readonly shortfallTexts: readonly string[];
  /** The unsafe entries' authored mechanisms of harm — the debrief's cards; empty otherwise. */
  readonly mechanismOfHarmTexts: readonly string[];
  readonly recordedAtMinutes: number;
}

/** Uncertainty & escalation, required escalations: one item per required expected escalation. */
export interface RequiredEscalationItem extends ItemCommon {
  readonly kind: 'required-escalation';
  readonly expectedEscalationId: string;
  readonly channelId: string;
  readonly whyText: string;
  /** The authored `byTime` in simulated minutes since T0; null when none is authored. */
  readonly dueAtMinutes: number | null;
  /** The learner's first attempt on the channel, whatever its outcome; null when none. */
  readonly initiatedAtMinutes: number | null;
}

/** Uncertainty & escalation, false certainty: one item per irreducibly uncertain medication. */
export interface FalseCertaintyItem extends ItemCommon {
  readonly kind: 'false-certainty';
  readonly medKey: MedKey;
  /** The authored actual-use facts about it marked irreducibly uncertain. */
  readonly actualUseIds: readonly string[];
  /** The working-history line's confidence; null when the history has no line for it. */
  readonly confidence: Confidence | null;
}

/** Uncertainty & escalation: one item per resolvable discrepancy a log entry stands for. */
export interface ResolvableDiscrepancyItem extends ItemCommon {
  readonly kind: 'resolvable-discrepancy';
  readonly discrepancyId: string;
  readonly title: string;
  readonly entryId: string;
  /** The medication's admission action at signature; null when it has no action line. */
  readonly action: ActionKind | null;
  /**
   * Every detectability path with the units accessed before signature: the debrief's pointer
   * to the path a deferral missed.
   */
  readonly paths: readonly PathProgress[];
}

/** Documentation, completeness: a visible medication's history line or a discrepancy-log entry. */
export interface CompletenessItem extends ItemCommon {
  readonly kind: 'completeness';
  readonly artifact: 'working-history' | 'discrepancy-log';
  readonly medKey: MedKey;
  /** The discrepancy-log entry; null for a working-history item. */
  readonly entryId: string | null;
}

/** Documentation, rationale match: an action line or a logged discrepancy's resolution. */
export interface RationaleMatchItem extends ItemCommon {
  readonly kind: 'rationale-match';
  readonly artifact: 'action-list' | 'discrepancy-log';
  readonly medKey: MedKey;
  /** The authored discrepancy (a discrepancy-log item); null for an action-list item. */
  readonly discrepancyId: string | null;
  /** The learner's log entry (a discrepancy-log item); null for an action-list item. */
  readonly entryId: string | null;
  /** The rationale-menu key the learner chose. */
  readonly chosenRationaleKey: string;
  /** The keys the authored entries carry; the item is met when the learner chose one. */
  readonly expectedRationaleKeys: readonly string[];
}

export type ScoreItem =
  | CoverageItem
  | SufficiencyItem
  | PrioritizationItem
  | DetectionItem
  | ActionSafetyItem
  | RequiredEscalationItem
  | FalseCertaintyItem
  | ResolvableDiscrepancyItem
  | CompletenessItem
  | RationaleMatchItem;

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

/** D-SCOR-005 (3): one tally. */
export interface ActionSafety {
  readonly actionLines: ItemGroup<ActionSafetyItem>;
}

/** D-SCOR-005 (3): three tallies, never summed. */
export interface UncertaintyAndEscalation {
  readonly requiredEscalations: ItemGroup<RequiredEscalationItem>;
  readonly falseCertainty: ItemGroup<FalseCertaintyItem>;
  readonly resolvableDiscrepancies: ItemGroup<ResolvableDiscrepancyItem>;
}

/** D-SCOR-005 (3): two tallies, never summed. */
export interface DocumentationQuality {
  readonly completeness: ItemGroup<CompletenessItem>;
  readonly rationaleMatch: ItemGroup<RationaleMatchItem>;
}

/** The five subscores at signature (D-SCOR-001), in its order. */
export interface Subscores {
  readonly informationSeeking: InformationSeeking;
  readonly discrepancyDetection: DiscrepancyDetection;
  readonly actionSafety: ActionSafety;
  readonly uncertaintyAndEscalation: UncertaintyAndEscalation;
  readonly documentationQuality: DocumentationQuality;
}
