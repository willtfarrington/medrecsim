// SPDX-License-Identifier: MIT
/**
 * Evidence-unit access for scoring (D-SCOR-004 (3); D-SCOR-005 (2); EP-12b). The reference
 * layer names evidence units as `kind:id` refs; this answers, from the folded state, when a unit
 * was first accessed and when the learner's own read first reached it, in simulated minutes.
 *
 * Accessed: a source opened, a claim or allergy claim revealed, a question asked (a node of that
 * id in any dialogue tree), an artifact examined, an escalation answered. The state freezes at
 * signature, so every access it holds came before it; a response still pending at signature was
 * never answered.
 *
 * Read: the same, except that an escalation's answer, and a claim first revealed by one, are
 * never a read. Only a read can be prioritization's "low-yield access first" (D-SCOR-005 (2)),
 * so an unnecessary escalation is never penalized (clinical-model §4.4).
 *
 * The refs are matched as the strings the state's records spell, so no parsing is needed (the
 * schema's own parser carries zod, which the engine runtime may not import).
 */
import type { SessionState } from '../core/state.ts';

export interface EvidenceAccess {
  /** First access of the unit, in simulated minutes since T0; null when never accessed. */
  accessedAt(ref: string): number | null;
  /** First read of the unit by the learner's own action; null when only an escalation reached it. */
  readAt(ref: string): number | null;
}

function noteEarliest(map: Map<string, number>, ref: string, atMinutes: number): void {
  const before = map.get(ref);
  if (before === undefined || atMinutes < before) map.set(ref, atMinutes);
}

export function evidenceAccess(state: SessionState): EvidenceAccess {
  const accessed = new Map<string, number>();
  const read = new Map<string, number>();
  const both = (ref: string, atMinutes: number) => {
    noteEarliest(accessed, ref, atMinutes);
    noteEarliest(read, ref, atMinutes);
  };

  for (const s of state.sources) both(`source:${s.sourceId}`, s.openedAtMinutes);
  for (const a of state.asked) both(`dialogue-node:${a.nodeId}`, a.atMinutes);
  for (const e of state.examined) both(`artifact:${e.artifactId}`, e.atMinutes);
  for (const r of state.reveals) {
    const ref = `claim:${r.claimId}`;
    if (r.via.kind === 'escalation-response') noteEarliest(accessed, ref, r.atMinutes);
    else both(ref, r.atMinutes);
  }
  for (const r of state.allergyReveals) {
    const ref = `allergy-claim:${r.claimId}`;
    if (r.via.kind === 'escalation-response') noteEarliest(accessed, ref, r.atMinutes);
    else both(ref, r.atMinutes);
  }
  for (const e of state.escalations) {
    if (e.answeredAtMinutes !== null)
      noteEarliest(accessed, `escalation-channel:${e.channelId}`, e.answeredAtMinutes);
  }

  return {
    accessedAt: (ref) => accessed.get(ref) ?? null,
    readAt: (ref) => read.get(ref) ?? null,
  };
}
