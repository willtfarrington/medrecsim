// SPDX-License-Identifier: MIT
/**
 * Uncertainty & escalation handling (clinical-model §4.4; D-SCOR-004 (5), D-SCOR-005 (3),
 * D-SCOR-006; EP-12d). Three tallies, never summed:
 *
 * - **required escalations** — one item per expected escalation marked required: met when the
 *   learner initiated one on its channel before signature and, when a `byTime` is authored, by
 *   then; partially met when the first attempt came later; not met when none was made. Any
 *   attempt counts — answered, voicemail, busy or closed (D-WF-005). Optional and unlisted
 *   escalations are never items, and initiating one costs no simulated time, so an unnecessary
 *   escalation is never penalized.
 * - **false certainty** — one item per medication whose actual use is authored irreducibly
 *   uncertain, judged only on its working-history line (D-SCOR-006): met when the line's
 *   confidence is probable or unverified, not met when verified; listed and not counted when
 *   the history has no line for it.
 * - **resolvable discrepancies** — one item per discrepancy with no `irreducible` path
 *   (TAXONOMY §3) that a log entry stands for at signature: met, or partially met when the
 *   medication's admission action is `defer-with-plan`, every path's progress being the
 *   debrief's pointer to the path the deferral missed.
 *
 * A discrepancy never logged counts under detection only. §4.4's "unresolved at signature
 * without an escalation or a rationale" never reaches scoring: the signature gate refuses it
 * (D-WF-005). A discrepancy frozen as a discussion item (D-RISK-004) is listed and not counted.
 */
import type { ReferenceDocument } from '@medrecsim/schema/reference';
import { medKeyOf, type MedKey } from '../core/actions.ts';
import type { EvidenceIndex } from '../core/evidence-index.ts';
import type { SessionState } from '../core/state.ts';
import { minutesBetween, parseIsoToEpochMs } from '../core/time.ts';
import type { EvidenceAccess } from './access.ts';
import { frozenOr, pathProgress } from './information-seeking.ts';
import type { DiscrepancyMatch } from './matching.ts';
import { groupOf, verdict } from './tally.ts';
import type {
  FalseCertaintyItem,
  RequiredEscalationItem,
  ResolvableDiscrepancyItem,
  UncertaintyAndEscalation,
} from './types.ts';

/**
 * A compiled `byTime` in simulated minutes since T0, rounded up like every authored instant
 * (never earlier than authored). The case loader refuses one that is not an absolute instant.
 */
export function dueAtMinutes(index: EvidenceIndex, byTime: string | undefined): number | null {
  if (byTime === undefined) return null;
  const ms = parseIsoToEpochMs(byTime);
  if (ms === null) throw new Error(`byTime is not an absolute ISO-8601 instant: ${byTime}`);
  return minutesBetween(index.t0EpochMs, ms);
}

function requiredEscalationItems(
  reference: ReferenceDocument,
  index: EvidenceIndex,
  state: SessionState,
): RequiredEscalationItem[] {
  return reference.expectedEscalations
    .filter((x) => x.required)
    .map((x): RequiredEscalationItem => {
      const due = dueAtMinutes(index, x.byTime);
      let first: number | null = null;
      for (const e of state.escalations) {
        if (e.channelId === x.channelId && (first === null || e.initiatedAtMinutes < first))
          first = e.initiatedAtMinutes;
      }
      return {
        kind: 'required-escalation',
        id: `required-escalation/${x.id}`,
        expectedEscalationId: x.id,
        channelId: x.channelId,
        whyText: x.whyText,
        dueAtMinutes: due,
        initiatedAtMinutes: first,
        ...(first === null
          ? verdict('not-met', 'never-initiated')
          : due !== null && first > due
            ? verdict('partially-met', 'initiated-late')
            : verdict('met', 'initiated')),
        freezeNoteText: null,
      };
    });
}

function falseCertaintyItems(
  reference: ReferenceDocument,
  state: SessionState,
): FalseCertaintyItem[] {
  // One item per medication, in authored order, however many irreducible facts name it.
  const factsByMed = new Map<MedKey, string[]>();
  for (const u of reference.actualUseState) {
    if (u.knowability.mark !== 'irreducibly-uncertain') continue;
    const medKey = medKeyOf(u);
    if (medKey === null) continue;
    const ids = factsByMed.get(medKey);
    if (ids === undefined) factsByMed.set(medKey, [u.id]);
    else ids.push(u.id);
  }
  return [...factsByMed].map(([medKey, actualUseIds]): FalseCertaintyItem => {
    const line = state.workspace.history.find((h) => h.medKey === medKey);
    return {
      kind: 'false-certainty',
      id: `false-certainty/${medKey}`,
      medKey,
      actualUseIds,
      confidence: line === undefined ? null : line.confidence,
      ...(line === undefined
        ? verdict('not-scored', 'no-history-line')
        : line.confidence === 'verified'
          ? verdict('not-met', 'marked-verified')
          : verdict('met', 'uncertainty-kept')),
      freezeNoteText: null,
    };
  });
}

function resolvableDiscrepancyItems(
  matches: readonly DiscrepancyMatch[],
  access: EvidenceAccess,
  state: SessionState,
): ResolvableDiscrepancyItem[] {
  const items: ResolvableDiscrepancyItem[] = [];
  for (const m of matches) {
    const d = m.discrepancy;
    // Never logged: detection's miss, not this one's. Irreducible: no path resolves it.
    if (m.entry === null || m.medKey === null) continue;
    if (d.detectabilityPaths.some((p) => p.detectability === 'irreducible')) continue;
    const medKey = m.medKey;
    const action = state.workspace.actionList.find((a) => a.medKey === medKey)?.action ?? null;
    items.push({
      kind: 'resolvable-discrepancy',
      id: `resolvable-discrepancy/${d.id}`,
      discrepancyId: d.id,
      title: d.title,
      entryId: m.entry.entryId,
      action,
      paths: pathProgress(d, access),
      ...(action === 'defer-with-plan'
        ? frozenOr(d, 'partially-met', ['deferred-resolvable'])
        : frozenOr(d, 'met', ['logged-not-deferred'])),
    });
  }
  return items;
}

export function scoreUncertainty(
  reference: ReferenceDocument,
  index: EvidenceIndex,
  state: SessionState,
  matches: readonly DiscrepancyMatch[],
  access: EvidenceAccess,
): UncertaintyAndEscalation {
  return {
    requiredEscalations: groupOf(requiredEscalationItems(reference, index, state)),
    falseCertainty: groupOf(falseCertaintyItems(reference, state)),
    resolvableDiscrepancies: groupOf(resolvableDiscrepancyItems(matches, access, state)),
  };
}
