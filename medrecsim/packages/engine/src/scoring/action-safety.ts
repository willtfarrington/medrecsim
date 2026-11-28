// SPDX-License-Identifier: MIT
/**
 * Action safety (clinical-model §4.3; D-SCOR-002, D-SCOR-004 (4), D-SCOR-005 (3); EP-12d). One
 * tally: one item per admission-action line at signature, matched on (medication, action)
 * against the authored action sets —
 *
 * - **met** — the pair is listed as accepted;
 * - **partially met** — listed as partially accepted, with each matched entry's shortfall text;
 * - **not met** — listed as unsafe, with each matched entry's mechanism-of-harm text (the
 *   debrief's card); an unsafe action is never blocked in-sim (D-SCOR-002), it surfaces here;
 * - an unlisted pair takes the case's default band, with no entry and no text.
 *
 * An entry's medication is its target's, or the one its discrepancy `involves` when the target
 * names only a discrepancy. A pair listed in two bands takes the more cautious one — unsafe,
 * then partially accepted (EP-20's validator is to forbid the overlap). A line judged against a
 * discussion item (D-RISK-004) is listed and not counted. The rationale the learner chose is
 * scored under documentation, never here. A medication without a line was never seen (the
 * signature gate requires a line for every seen one) and counts under detection and
 * information seeking.
 */
import type { ActionSets, ReferenceDocument } from '@medrecsim/schema/reference';
import { medKeyOf, type AdmissionActionEntry, type MedKey } from '../core/actions.ts';
import { isDiscussionItem } from './information-seeking.ts';
import { groupOf, verdict } from './tally.ts';
import type {
  ActionBand,
  ActionSafety,
  ActionSafetyItem,
  ItemOutcome,
  ReasonCode,
} from './types.ts';

/** An authored action-set entry with its band and the medication it is about. */
export type BandedEntry =
  | {
      readonly band: 'accepted';
      readonly entry: ActionSets['accepted'][number];
      readonly medKey: MedKey;
    }
  | {
      readonly band: 'partially-accepted';
      readonly entry: ActionSets['partiallyAccepted'][number];
      readonly medKey: MedKey;
    }
  | {
      readonly band: 'unsafe';
      readonly entry: ActionSets['unsafe'][number];
      readonly medKey: MedKey;
    };

/** The order the more cautious band wins in, when a pair is listed in more than one. */
const MOST_CAUTIOUS_FIRST: readonly ActionBand[] = ['unsafe', 'partially-accepted', 'accepted'];

/** An action-set entry's medication: its target's own, or the one its discrepancy involves. */
export function actionTargetMedKeyOf(
  reference: ReferenceDocument,
): (target: ActionSets['accepted'][number]['target']) => MedKey | null {
  const medOfDiscrepancy = new Map(
    reference.discrepancies.map((d) => [d.id, medKeyOf(d.involves)] as const),
  );
  return (target) => {
    const own = medKeyOf(target);
    if (own !== null || target.discrepancyId === undefined) return own;
    return medOfDiscrepancy.get(target.discrepancyId) ?? null;
  };
}

/** Every authored entry that names a medication, directly or through its discrepancy. */
export function bandedEntries(reference: ReferenceDocument): BandedEntry[] {
  const medOf = actionTargetMedKeyOf(reference);
  const out: BandedEntry[] = [];
  const sets = reference.actionSets;
  for (const entry of sets.accepted) {
    const medKey = medOf(entry.target);
    if (medKey !== null) out.push({ band: 'accepted', entry, medKey });
  }
  for (const entry of sets.partiallyAccepted) {
    const medKey = medOf(entry.target);
    if (medKey !== null) out.push({ band: 'partially-accepted', entry, medKey });
  }
  for (const entry of sets.unsafe) {
    const medKey = medOf(entry.target);
    if (medKey !== null) out.push({ band: 'unsafe', entry, medKey });
  }
  return out;
}

/** What an action line falls under. */
export interface LineMatch {
  readonly line: AdmissionActionEntry;
  readonly band: ActionBand;
  /** The entries of that band listing the line's pair; empty when the default band decided. */
  readonly entries: readonly BandedEntry[];
  /** The pair is listed in more than one band. */
  readonly conflicting: boolean;
}

export function matchActionLine(
  line: AdmissionActionEntry,
  banded: readonly BandedEntry[],
  defaultBand: ActionBand,
): LineMatch {
  const listing = banded.filter((b) => b.medKey === line.medKey && b.entry.action === line.action);
  const band = MOST_CAUTIOUS_FIRST.find((x) => listing.some((b) => b.band === x));
  if (band === undefined) return { line, band: defaultBand, entries: [], conflicting: false };
  return {
    line,
    band,
    entries: listing.filter((b) => b.band === band),
    conflicting: listing.some((b) => b.band !== band),
  };
}

/** The first discussion item (D-RISK-004) among the entries a line is judged against. */
export function frozenEntryOf(entries: readonly BandedEntry[]): BandedEntry | undefined {
  return entries.find((b) => isDiscussionItem(b.entry));
}

const BAND_VERDICT: Record<ActionBand, { outcome: ItemOutcome; reason: ReasonCode }> = {
  accepted: { outcome: 'met', reason: 'accepted-action' },
  'partially-accepted': { outcome: 'partially-met', reason: 'partially-accepted-action' },
  unsafe: { outcome: 'not-met', reason: 'unsafe-action' },
};

function actionSafetyItem(m: LineMatch): ActionSafetyItem {
  const frozen = frozenEntryOf(m.entries);
  const reasons: ReasonCode[] = [BAND_VERDICT[m.band].reason];
  if (m.entries.length === 0) reasons.push('default-band');
  if (m.conflicting) reasons.push('conflicting-bands');
  return {
    kind: 'action-safety',
    id: `action-safety/${m.line.medKey}`,
    medKey: m.line.medKey,
    action: m.line.action,
    band: m.band,
    actionEntryIds: m.entries.map((b) => b.entry.id),
    shortfallTexts: m.entries.flatMap((b) =>
      b.band === 'partially-accepted' ? [b.entry.shortfallText] : [],
    ),
    mechanismOfHarmTexts: m.entries.flatMap((b) =>
      b.band === 'unsafe' ? [b.entry.mechanismOfHarm.text] : [],
    ),
    recordedAtMinutes: m.line.recordedAtMinutes,
    ...(frozen === undefined
      ? { ...verdict(BAND_VERDICT[m.band].outcome, ...reasons), freezeNoteText: null }
      : {
          ...verdict('not-scored', 'discussion-item'),
          freezeNoteText: frozen.entry.freezeNoteText ?? null,
        }),
  };
}

export function scoreActionSafety(lines: readonly LineMatch[]): ActionSafety {
  return { actionLines: groupOf(lines.map(actionSafetyItem)) };
}
