// SPDX-License-Identifier: MIT
/**
 * The debrief's event log (clinical-model §4 "Debrief data contract"; EP-12c), derived from the
 * action log and never authored. The log is folded again through the reducer, and each action's
 * events are read from what it changed in the state: the sources opened, questions asked and
 * artifacts examined (with the claims they revealed), the escalation calls, the authored triggers
 * the clock crossed, the workspace lines added, changed or removed, the hints shown and the
 * signature. The fold is the same pure reducer the session ran, so the same log always yields the
 * same events.
 *
 * Order. Every event carries its action's log position (`seq`) and its simulated minute; within
 * one action the events keep causal order: a call or a wait first, then the triggers the clock
 * crossed (at their authored instants, in the order they fired), then the access the action's
 * cost paid for (at the minute after the cost), then workspace edits, hints and the signature,
 * which cost no time. So minutes never decrease along the log.
 */
import { stableStringify } from '../core/serialize.ts';
import type { LearnerAction } from '../core/actions.ts';
import { channelWindowAt } from '../core/clock.ts';
import type { ReduceContext } from '../core/context.ts';
import { pendingEscalation } from '../core/escalation.ts';
import type { EvidenceIndex } from '../core/evidence-index.ts';
import { reduce } from '../core/reduce.ts';
import {
  initialState,
  type EscalationRecord,
  type RevealRecord,
  type RevealVia,
  type SessionState,
} from '../core/state.ts';
import type {
  DebriefEvent,
  EscalationInitiatedEvent,
  Revealed,
  WorkspaceChange,
  WorkspaceEditedEvent,
} from './types.ts';

export interface EventLog {
  readonly events: readonly DebriefEvent[];
  /** The simulated clock after each action, by log position. */
  readonly clockAfter: readonly number[];
}

function sameVia(a: RevealVia, b: RevealVia): boolean {
  return stableStringify(a) === stableStringify(b);
}

function revealedBy(
  reveals: readonly RevealRecord[],
  allergyReveals: readonly RevealRecord[],
  via: RevealVia,
): Revealed {
  return {
    claimIds: reveals.filter((r) => sameVia(r.via, via)).map((r) => r.claimId),
    allergyClaimIds: allergyReveals.filter((r) => sameVia(r.via, via)).map((r) => r.claimId),
  };
}

/** What a call met, read back from its record (a zero-latency answer has already arrived). */
function outcomeAtCall(
  index: EvidenceIndex,
  record: EscalationRecord,
): EscalationInitiatedEvent['outcome'] {
  if (record.retryAfterMinutes !== null) return 'busy';
  if (record.respondsAtMinutes === null) return 'closed';
  const channel = index.channels.get(record.channelId);
  if (channel === undefined) return 'awaiting-response';
  return channelWindowAt(index, channel, record.initiatedAtMinutes).open
    ? 'awaiting-response'
    : 'voicemail-left';
}

interface LineDiff<T> {
  readonly change: WorkspaceChange;
  readonly before: T | null;
  readonly after: T | null;
}

/** Lines added or changed (in the new order), then lines removed (in the old order). */
function diffLines<T>(
  before: readonly T[],
  after: readonly T[],
  keyOf: (line: T) => string,
): LineDiff<T>[] {
  const out: LineDiff<T>[] = [];
  const old = new Map(before.map((l) => [keyOf(l), l] as const));
  const kept = new Set<string>();
  for (const line of after) {
    const key = keyOf(line);
    kept.add(key);
    const was = old.get(key);
    if (was === undefined) out.push({ change: 'added', before: null, after: line });
    else if (stableStringify(was) !== stableStringify(line))
      out.push({ change: 'changed', before: was, after: line });
  }
  for (const line of before) {
    if (!kept.has(keyOf(line))) out.push({ change: 'removed', before: line, after: null });
  }
  return out;
}

function workspaceEdits(
  seq: number,
  atMinutes: number,
  before: SessionState,
  after: SessionState,
): WorkspaceEditedEvent[] {
  const b = before.workspace;
  const a = after.workspace;
  const base = { seq, atMinutes, kind: 'workspace-edited' as const };
  const out: WorkspaceEditedEvent[] = [];
  for (const d of diffLines(b.history, a.history, (l) => l.medKey)) {
    const line = d.after ?? d.before;
    if (line !== null)
      out.push({ ...base, artifact: 'working-history', medKey: line.medKey, ...d });
  }
  for (const d of diffLines(b.discrepancyLog, a.discrepancyLog, (l) => l.entryId)) {
    const line = d.after ?? d.before;
    if (line !== null)
      out.push({
        ...base,
        artifact: 'discrepancy-log',
        medKey: line.medKey,
        entryId: line.entryId,
        ...d,
      });
  }
  for (const d of diffLines(b.actionList, a.actionList, (l) => l.medKey)) {
    const line = d.after ?? d.before;
    if (line !== null) out.push({ ...base, artifact: 'action-list', medKey: line.medKey, ...d });
  }
  return out;
}

/** The events one applied action produced, in causal order. */
function eventsOf(
  ctx: ReduceContext,
  seq: number,
  action: LearnerAction,
  before: SessionState,
  after: SessionState,
  targetOf: (hintId: string) => string | null,
): DebriefEvent[] {
  const { index } = ctx;
  const reveals = after.reveals.slice(before.reveals.length);
  const allergyReveals = after.allergyReveals.slice(before.allergyReveals.length);
  const clock = after.clock.minutesSinceT0;
  const calls: DebriefEvent[] = [];
  const fired: DebriefEvent[] = [];
  const accesses: DebriefEvent[] = [];
  const edits: DebriefEvent[] = [];

  // The reducer refuses unknown channels and an await with nothing pending, so the lookups
  // below always find their record; a miss would be an engine fault and yields no event.
  for (const record of after.escalations.slice(before.escalations.length)) {
    const channel = index.channels.get(record.channelId);
    if (channel === undefined) continue;
    calls.push({
      kind: 'escalation-initiated',
      seq,
      atMinutes: record.initiatedAtMinutes,
      channelId: record.channelId,
      channel: channel.channel,
      attempt: record.attempt,
      outcome: outcomeAtCall(index, record),
      latencyMinutes:
        record.respondsAtMinutes === null
          ? null
          : record.respondsAtMinutes - record.initiatedAtMinutes,
      respondsAtMinutes: record.respondsAtMinutes,
      retryAfterMinutes: record.retryAfterMinutes,
      nextOpensAtMinutes: record.nextOpensAtMinutes,
    });
  }
  const pending =
    action.type === 'await-escalation' ? pendingEscalation(before, action.channelId) : undefined;
  if (pending !== undefined) {
    calls.push({
      kind: 'escalation-awaited',
      seq,
      atMinutes: before.clock.minutesSinceT0,
      channelId: pending.channelId,
      attempt: pending.attempt,
      waitedMinutes: clock - before.clock.minutesSinceT0,
    });
  }

  for (const f of after.timeline.slice(before.timeline.length)) {
    const e = f.event;
    const at = { seq, atMinutes: e.atMinutes, firedAtMinutes: f.firedAtMinutes };
    switch (e.kind) {
      case 'source-available':
        fired.push({ kind: 'source-available', ...at, sourceId: e.sourceId });
        break;
      case 'escalation-response':
        fired.push({
          kind: 'escalation-response',
          ...at,
          channelId: e.channelId,
          attempt: e.attempt,
          revealed: revealedBy(reveals, allergyReveals, {
            kind: 'escalation-response',
            channelId: e.channelId,
            attempt: e.attempt,
          }),
        });
        break;
      case 'escalation-retry-available':
      case 'escalation-window-opens':
        fired.push({ kind: e.kind, ...at, channelId: e.channelId, attempt: e.attempt });
        break;
    }
  }

  for (const s of after.sources.slice(before.sources.length)) {
    const source = index.sources.get(s.sourceId);
    if (source === undefined) continue;
    accesses.push({
      kind: 'source-opened',
      seq,
      atMinutes: s.openedAtMinutes,
      sourceId: s.sourceId,
      sourceType: source.type,
      costMinutes: source.accessCostMinutes,
      revealed: revealedBy(reveals, allergyReveals, { kind: 'source-open', sourceId: s.sourceId }),
    });
  }
  for (const x of after.examined.slice(before.examined.length)) {
    const artifact = index.artifacts.get(x.artifactId);
    if (artifact === undefined) continue;
    accesses.push({
      kind: 'artifact-examined',
      seq,
      atMinutes: x.atMinutes,
      artifactId: x.artifactId,
      sourceId: artifact.sourceId,
      costMinutes: artifact.examineCostMinutes,
      revealed: revealedBy(reveals, allergyReveals, {
        kind: 'artifact',
        artifactId: x.artifactId,
      }),
    });
  }
  for (const q of after.asked.slice(before.asked.length)) {
    const indexed = index.nodes.get(`${q.treeId}/${q.nodeId}`);
    if (indexed === undefined) continue;
    const { tree, node } = indexed;
    accesses.push({
      kind: 'question-asked',
      seq,
      atMinutes: q.atMinutes,
      treeId: q.treeId,
      nodeId: q.nodeId,
      sourceId: tree.sourceId,
      interlocutor: tree.interlocutor,
      viaInterpreter: tree.viaInterpreter,
      reliability: node.reliabilityModifier ?? tree.baselineReliability,
      costMinutes: node.costMinutes,
      revealed: revealedBy(reveals, allergyReveals, {
        kind: 'dialogue-node',
        treeId: q.treeId,
        nodeId: q.nodeId,
      }),
    });
  }

  edits.push(...workspaceEdits(seq, clock, before, after));
  for (const h of after.hints.slice(before.hints.length)) {
    edits.push({
      kind: 'hint-shown',
      seq,
      atMinutes: h.atMinutes,
      hintId: h.hintId,
      tier: h.tier,
      targetDiscrepancyId: targetOf(h.hintId),
    });
  }
  if (after.signedAtMinutes !== null && before.signedAtMinutes === null)
    edits.push({ kind: 'signed', seq, atMinutes: after.signedAtMinutes });

  return [...calls, ...fired, ...accesses, ...edits];
}

/**
 * Folds the applied log again from the initial state and returns its events. Every action in it
 * was accepted by the same reducer, so a refusal here is an engine fault and throws.
 */
export function deriveEvents(
  ctx: ReduceContext,
  log: readonly LearnerAction[],
  targetOf: (hintId: string) => string | null,
): EventLog {
  const events: DebriefEvent[] = [];
  const clockAfter: number[] = [];
  let state = initialState(ctx.index);
  log.forEach((action, seq) => {
    const r = reduce(ctx, state, action, { allowSign: true });
    if (!r.ok) throw new Error(`debrief: log entry ${seq} no longer replays (${r.error.code})`);
    events.push(...eventsOf(ctx, seq, action, state, r.value, targetOf));
    state = r.value;
    clockAfter.push(state.clock.minutesSinceT0);
  });
  return { events, clockAfter };
}
