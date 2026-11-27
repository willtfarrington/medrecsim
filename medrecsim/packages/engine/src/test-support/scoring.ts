// SPDX-License-Identifier: MIT
/**
 * Test support for the subscores (EP-12b): exemplar variants mutated in memory (never a content
 * file), sessions signed through the D-WF-004 gate, and a generic walk over every item the
 * debrief returns — generic, so the property tests cover each subscore EP-12d adds unchanged.
 */
import type { Discrepancy } from '@medrecsim/schema/reference';
import type { ActionKind } from '@medrecsim/schema/vocab';
import type { CompiledCase } from '../case-loader.ts';
import type { DiscrepancyEntry, LearnerAction } from '../core/actions.ts';
import type { ItemOutcome, ScoreItem, Subscores } from '../scoring/types.ts';
import type { Session } from '../session.ts';
import { exemplarCase } from './exemplar.ts';
import { must, run } from './session.ts';

export const ALPHA = 'rx:rx-placeholder-alpha';
export const BETA = 'rx:rx-placeholder-beta';
export const TABLET = 'label:PLACEHOLDER — a small white tablet the patient cannot name';

/** A fresh exemplar with `edit` applied (a deep clone; content files are never touched). */
export function variantCase(edit: (c: CompiledCase) => void = () => undefined): CompiledCase {
  const c = exemplarCase();
  edit(c);
  return c;
}

export function discrepancyOf(c: CompiledCase, id: string): Discrepancy {
  const d = c.reference.discrepancies.find((x) => x.id === id);
  if (d === undefined) throw new Error(`no discrepancy ${id}`);
  return d;
}

/** Tags evidence units, replacing the exemplar's yield list. */
export function setYield(
  c: CompiledCase,
  tags: Record<string, 'critical' | 'corroborating' | 'low-yield'>,
) {
  c.reference.evidenceYield = Object.entries(tags).map(([ref, y]) => ({ ref, yield: y }));
}

/** Gives every seen medication without a status an `unable-to-verify` line, then signs. */
export function signWithStatuses(session: Session): Subscores {
  for (const b of session.canSign().blocking) {
    if (b.code === 'medication-without-status')
      run(session, {
        type: 'action-list/set',
        entry: {
          medKey: b.medKey,
          action: 'unable-to-verify',
          rationaleKey: 'rat-unable-to-verify',
        },
      });
  }
  must(session.sign());
  return subscoresOf(session);
}

export function subscoresOf(session: Session): Subscores {
  const d = session.getDebrief();
  if (!d.available) throw new Error(`debrief not available: ${d.reason}`);
  return d.subscores;
}

/** A resolved log entry (rationale from the exemplar's menu), for detection tests. */
export function logEntry(
  entryId: string,
  medKey: string,
  classification: DiscrepancyEntry['classification'],
  claimIds: readonly string[] = [],
): LearnerAction {
  return {
    type: 'discrepancy/set',
    entry: {
      entryId,
      medKey,
      classification,
      claimIds,
      resolution: { kind: 'resolved-with-rationale', rationaleKey: 'rat-patient-stopped' },
    },
  };
}

export function hintTriple(hintId: string): LearnerAction[] {
  return [
    { type: 'request-hint', hintId, tier: 'nudge' },
    { type: 'request-hint', hintId, tier: 'directed' },
    { type: 'request-hint', hintId, tier: 'reveal-source' },
  ];
}

/** Every item of every group of every subscore, in order. */
export function allItems(subscores: Subscores): ScoreItem[] {
  const out: ScoreItem[] = [];
  for (const subscore of Object.values(subscores) as Record<string, { items: ScoreItem[] }>[]) {
    for (const group of Object.values(subscore)) out.push(...group.items);
  }
  return out;
}

export function itemById(subscores: Subscores, id: string): ScoreItem {
  const item = allItems(subscores).find((i) => i.id === id);
  if (item === undefined) throw new Error(`no item ${id}`);
  return item;
}

/** Outcome order for "never lowers": not met < partially met < met; not-scored stands apart. */
export const OUTCOME_RANK: Record<ItemOutcome, number> = {
  'not-met': 0,
  'partially-met': 1,
  met: 2,
  'not-scored': -1,
};

/**
 * Completes a generated workspace so the gate passes, then signs: a status line for each seen
 * medication, and a rationale for each open or unbacked escalated entry, the choices cycling
 * through the generated lists. Returns whether the signature went through.
 */
export function completeAndSign(
  session: Session,
  kinds: readonly ActionKind[],
  rationaleKeys: readonly string[],
): boolean {
  let n = 0;
  const pick = <T>(xs: readonly T[]): T => xs[n++ % xs.length] as T;
  for (const b of session.canSign().blocking) {
    if (b.code === 'medication-without-status') {
      session.dispatch({
        type: 'action-list/set',
        entry: { medKey: b.medKey, action: pick(kinds), rationaleKey: pick(rationaleKeys) },
      });
    } else if (b.code === 'discrepancy-unresolved' || b.code === 'escalation-not-initiated') {
      const entry = session
        .getState()
        .workspace.discrepancyLog.find((e) => e.entryId === b.entryId);
      if (entry !== undefined)
        session.dispatch({
          type: 'discrepancy/set',
          entry: {
            ...entry,
            resolution: { kind: 'resolved-with-rationale', rationaleKey: pick(rationaleKeys) },
          },
        });
    }
  }
  return session.sign().ok;
}
