// SPDX-License-Identifier: MIT
/**
 * Documentation quality (clinical-model §4.5; D-MED-004, D-SCOR-004 (6), D-SCOR-005 (3);
 * EP-12d). Two tallies, never summed:
 *
 * - **completeness** — one item per visible medication: met when its working-history line cites
 *   at least one claim, partially met when the line cites none, not met when there is no line;
 *   and one per discrepancy-log entry: met when it is classified and cites a claim, partially
 *   met when one of the two is missing, not met when both are. The action list needs no item:
 *   every line carries an action and a rationale key by construction, and the signature gate
 *   requires one for every seen medication.
 * - **rationale match** — one item per action line whose (medication, action) the accepted or
 *   partially accepted entries list with a rationale key (action safety's match, its band
 *   decided): met when the learner chose one of those keys; and one per logged discrepancy
 *   resolved with a rationale: met when the key is one the accepted entries naming that
 *   discrepancy carry. Otherwise not met. A logged discrepancy that no keyed accepted entry
 *   names has nothing authored to judge it by and is listed and not counted, as is an item
 *   judged against a discussion item (D-RISK-004).
 */
import type { ReferenceDocument } from '@medrecsim/schema/reference';
import type { EvidenceIndex } from '../core/evidence-index.ts';
import { visibleMedications, type SessionState } from '../core/state.ts';
import { frozenEntryOf, type LineMatch } from './action-safety.ts';
import { frozenOr, isDiscussionItem } from './information-seeking.ts';
import type { DiscrepancyMatch } from './matching.ts';
import { groupOf, verdict } from './tally.ts';
import type {
  CompletenessItem,
  DocumentationQuality,
  RationaleMatchItem,
  ReasonCode,
} from './types.ts';

function completenessItems(index: EvidenceIndex, state: SessionState): CompletenessItem[] {
  const items: CompletenessItem[] = [];
  for (const med of visibleMedications(index, state)) {
    const line = state.workspace.history.find((h) => h.medKey === med.medKey);
    items.push({
      kind: 'completeness',
      id: `completeness/working-history/${med.medKey}`,
      artifact: 'working-history',
      medKey: med.medKey,
      entryId: null,
      ...(line === undefined
        ? verdict('not-met', 'no-history-line')
        : line.claimIds.length > 0
          ? verdict('met', 'cites-claim')
          : verdict('partially-met', 'cites-no-claim')),
      freezeNoteText: null,
    });
  }
  for (const e of state.workspace.discrepancyLog) {
    const shortfalls: ReasonCode[] = [];
    if (e.classification === null) shortfalls.push('unclassified');
    if (e.claimIds.length === 0) shortfalls.push('cites-no-claim');
    items.push({
      kind: 'completeness',
      id: `completeness/discrepancy-log/${e.entryId}`,
      artifact: 'discrepancy-log',
      medKey: e.medKey,
      entryId: e.entryId,
      ...(shortfalls.length === 0
        ? verdict('met', 'classified', 'cites-claim')
        : verdict(shortfalls.length === 1 ? 'partially-met' : 'not-met', ...shortfalls)),
      freezeNoteText: null,
    });
  }
  return items;
}

/** The distinct rationale keys the entries carry, in authored order. */
function keysOf(entries: readonly { readonly rationaleKey?: string | undefined }[]): string[] {
  const keys: string[] = [];
  for (const e of entries) {
    if (e.rationaleKey !== undefined && !keys.includes(e.rationaleKey)) keys.push(e.rationaleKey);
  }
  return keys;
}

function matchVerdict(expected: readonly string[], chosen: string) {
  return expected.includes(chosen)
    ? verdict('met', 'rationale-matches')
    : verdict('not-met', 'rationale-differs');
}

function actionLineItems(lines: readonly LineMatch[]): RationaleMatchItem[] {
  const items: RationaleMatchItem[] = [];
  for (const m of lines) {
    // Unsafe or unlisted: no authored rationale to match (action safety judged the line).
    if (m.band === 'unsafe' || m.entries.length === 0) continue;
    const expected = keysOf(m.entries.map((b) => b.entry));
    if (expected.length === 0) continue;
    const frozen = frozenEntryOf(m.entries);
    items.push({
      kind: 'rationale-match',
      id: `rationale-match/action-list/${m.line.medKey}`,
      artifact: 'action-list',
      medKey: m.line.medKey,
      discrepancyId: null,
      entryId: null,
      chosenRationaleKey: m.line.rationaleKey,
      expectedRationaleKeys: expected,
      ...(frozen === undefined
        ? { ...matchVerdict(expected, m.line.rationaleKey), freezeNoteText: null }
        : {
            ...verdict('not-scored', 'discussion-item'),
            freezeNoteText: frozen.entry.freezeNoteText ?? null,
          }),
    });
  }
  return items;
}

function discrepancyItems(
  reference: ReferenceDocument,
  matches: readonly DiscrepancyMatch[],
): RationaleMatchItem[] {
  const items: RationaleMatchItem[] = [];
  for (const m of matches) {
    const e = m.entry;
    if (e === null || e.resolution.kind !== 'resolved-with-rationale') continue;
    const d = m.discrepancy;
    const naming = reference.actionSets.accepted.filter(
      (a) => a.target.discrepancyId === d.id && a.rationaleKey !== undefined,
    );
    const expected = keysOf(naming);
    const chosen = e.resolution.rationaleKey;
    const judged =
      expected.length === 0
        ? verdict('not-scored', 'no-rationale-key-authored')
        : matchVerdict(expected, chosen);
    const frozenEntry = naming.find((a) => isDiscussionItem(a));
    items.push({
      kind: 'rationale-match',
      id: `rationale-match/discrepancy-log/${d.id}`,
      artifact: 'discrepancy-log',
      medKey: e.medKey,
      discrepancyId: d.id,
      entryId: e.entryId,
      chosenRationaleKey: chosen,
      expectedRationaleKeys: expected,
      ...(isDiscussionItem(d) || frozenEntry === undefined
        ? frozenOr(d, judged.outcome, judged.reasons)
        : {
            ...verdict('not-scored', 'discussion-item'),
            freezeNoteText: frozenEntry.freezeNoteText ?? null,
          }),
    });
  }
  return items;
}

export function scoreDocumentation(
  reference: ReferenceDocument,
  index: EvidenceIndex,
  state: SessionState,
  lines: readonly LineMatch[],
  matches: readonly DiscrepancyMatch[],
): DocumentationQuality {
  return {
    completeness: groupOf(completenessItems(index, state)),
    rationaleMatch: groupOf([...actionLineItems(lines), ...discrepancyItems(reference, matches)]),
  };
}
