// SPDX-License-Identifier: MIT
/**
 * The debrief data at signature (D-PED-002; clinical-model §4 "Debrief data contract"; EP-12c):
 * the event log derived from the action log, joined against the authored reference layer. A pure
 * function of the compiled case, the evidence index, the signed state and the log, like the
 * subscores; it reads the reference layer, so it lives outside the engine's evidence-only core,
 * behind the seam: `getDebrief()` is its only caller, after signature.
 *
 * Per discrepancy, the overlay spine EP-24 draws:
 *
 * - **earliest-knowable** — the first minute every unit of one detectability path was within
 *   reach (`knowable.ts`, the owner's rule D-PED-003), with that path;
 * - **accessed** — the first minute the learner had accessed every unit of one path, with it;
 * - **logged** — the first find (`matchDiscrepancies`), its minute and log position.
 *
 * A path the taxonomy marks `irreducible` yields no knowledge (INV-DISC-003, EP-20), so it is
 * never knowable and never counts as accessed; its units still carry their minutes.
 */
import type { ActionSets, ReferenceDocument } from '@medrecsim/schema/reference';
import { medKeyOf, type LearnerAction } from '../core/actions.ts';
import type { ReduceContext } from '../core/context.ts';
import type { EvidenceIndex } from '../core/evidence-index.ts';
import type { RevealRecord, SessionState } from '../core/state.ts';
import type { CompiledCase } from '../case-loader.ts';
import { evidenceAccess } from '../scoring/access.ts';
import { actionTargetMedKeyOf } from '../scoring/action-safety.ts';
import { displayTier } from '../scoring/detection.ts';
import { matchDiscrepancies } from '../scoring/matching.ts';
import { dueAtMinutes } from '../scoring/uncertainty.ts';
import { deriveEvents } from './events.ts';
import { knowableAtOf, latestOfAll } from './knowable.ts';
import type {
  ActionEntryCard,
  DebriefData,
  DiscrepancyDebrief,
  PathMinute,
  PathTiming,
} from './types.ts';

export interface DebriefInput {
  readonly compiled: CompiledCase;
  readonly index: EvidenceIndex;
  /** The reduce context the session runs (the log is folded again with it). */
  readonly ctx: ReduceContext;
  /** The signed state. */
  readonly state: SessionState;
  /** The applied log, ending with the signature. */
  readonly log: readonly LearnerAction[];
}

/** The earliest minute among the paths that are not `irreducible`, with the first such path. */
function firstPath(
  paths: readonly PathTiming[],
  minuteOf: (p: PathTiming) => number | null,
): PathMinute | null {
  let out: PathMinute | null = null;
  for (const [pathIndex, p] of paths.entries()) {
    if (p.detectability === 'irreducible') continue;
    const at = minuteOf(p);
    if (at !== null && (out === null || at < out.atMinutes)) out = { atMinutes: at, pathIndex };
  }
  return out;
}

function revealOf(reveals: readonly RevealRecord[], claimId: string) {
  const r = reveals.find((x) => x.claimId === claimId);
  return { revealedAtMinutes: r?.atMinutes ?? null, revealedVia: r?.via ?? null };
}

function actionEntries(reference: ReferenceDocument): ActionEntryCard[] {
  const medOf = actionTargetMedKeyOf(reference);
  const card = (
    entry: ActionSets['accepted'][number],
    band: ActionEntryCard['band'],
  ): ActionEntryCard => ({
    actionEntryId: entry.id,
    band,
    medKey: medOf(entry.target),
    discrepancyId: entry.target.discrepancyId ?? null,
    action: entry.action,
    rationaleKey: entry.rationaleKey ?? null,
    rationaleText: entry.rationaleText ?? null,
    shortfallText: null,
    mechanismOfHarm: null,
    citationIds: [...(entry.citations ?? [])],
    scoring: entry.scoring,
    freezeNoteText: entry.freezeNoteText ?? null,
  });
  const sets = reference.actionSets;
  return [
    ...sets.accepted.map((e) => card(e, 'accepted')),
    ...sets.partiallyAccepted.map((e) => ({
      ...card(e, 'partially-accepted'),
      shortfallText: e.shortfallText,
    })),
    ...sets.unsafe.map((e) => ({
      ...card(e, 'unsafe'),
      mechanismOfHarm: {
        text: e.mechanismOfHarm.text,
        inevitabilityAuthored: e.mechanismOfHarm.inevitabilityAuthored,
        citationIds: [...(e.mechanismOfHarm.citations ?? [])],
      },
    })),
  ];
}

export function buildDebrief(input: DebriefInput): DebriefData {
  const { compiled, index, ctx, state, log } = input;
  const reference = compiled.reference;
  if (state.signedAtMinutes === null) throw new Error('debrief: the case is not signed');

  const targetOf = new Map(reference.hints.map((h) => [h.id, h.targetDiscrepancyId] as const));
  const { events, clockAfter } = deriveEvents(ctx, log, (id) => targetOf.get(id) ?? null);
  const access = evidenceAccess(state);
  const knowableAt = knowableAtOf(index);
  const matches = matchDiscrepancies(reference.discrepancies, state.workspace.discrepancyLog, log);

  const discrepancies = reference.discrepancies.map((d, i): DiscrepancyDebrief => {
    const match = matches[i];
    const paths = d.detectabilityPaths.map((p): PathTiming => {
      const units = p.requires.map((ref) => ({
        ref,
        knowableAtMinutes: knowableAt(ref),
        accessedAtMinutes: access.accessedAt(ref),
      }));
      return {
        detectability: p.detectability,
        units,
        knowableAtMinutes:
          p.detectability === 'irreducible'
            ? null
            : latestOfAll(units.map((u) => u.knowableAtMinutes)),
        completedAtMinutes: latestOfAll(units.map((u) => u.accessedAtMinutes)),
      };
    });
    const foundAt = match?.foundAtSeq ?? null;
    // A find is a `discrepancy/set`, which spends no time: its minute is the clock after it.
    const foundAtMinutes = foundAt === null ? undefined : clockAfter[foundAt];
    return {
      discrepancyId: d.id,
      title: d.title,
      medKey: medKeyOf(d.involves),
      type: d.type,
      mechanism: d.mechanism,
      secondaryMechanisms: [...(d.secondaryMechanisms ?? [])],
      acceptedClassifications: (d.acceptedClassifications ?? []).map((c) => ({
        type: c.type,
        mechanism: c.mechanism,
      })),
      urgency: d.urgency,
      severity: d.severity,
      reversibility: d.reversibility,
      timeToHarm: d.timeToHarm,
      tier: displayTier(d.urgency, d.severity),
      resolutionExpectation: {
        kind: d.resolutionExpectation.kind,
        detailText: d.resolutionExpectation.detailText,
      },
      scoring: d.scoring,
      freezeNoteText: d.freezeNoteText ?? null,
      teachingNoteId: d.teachingNoteId ?? null,
      citationIds: [...(d.citations ?? [])],
      regimenId: d.involves.regimenId ?? null,
      actualUseId: d.involves.actualUseId ?? null,
      claims: (d.involves.claimIds ?? []).flatMap((claimId) => {
        const c = index.claims.get(claimId);
        if (c === undefined) return [];
        return [
          {
            claimId,
            sourceId: c.sourceId,
            claimStatus: c.claimStatus,
            eventTime: c.eventTime,
            documentationTime: c.documentationTime,
            ...revealOf(state.reveals, claimId),
          },
        ];
      }),
      allergyClaims: (d.involves.allergyClaimIds ?? []).flatMap((allergyClaimId) => {
        const a = index.allergyClaims.get(allergyClaimId);
        if (a === undefined) return [];
        return [
          {
            allergyClaimId,
            sourceId: a.sourceId,
            eventTime: a.eventTime,
            documentationTime: a.documentationTime,
            ...revealOf(state.allergyReveals, allergyClaimId),
          },
        ];
      }),
      entryId: match?.entry?.entryId ?? null,
      paths,
      earliestKnowable: firstPath(paths, (p) => p.knowableAtMinutes),
      accessed: firstPath(paths, (p) => p.completedAtMinutes),
      logged:
        foundAt === null || foundAtMinutes === undefined
          ? null
          : { atMinutes: foundAtMinutes, seq: foundAt },
    };
  });

  const entries = actionEntries(reference);
  const rationaleMenu = reference.actionSets.rationaleMenu.map((m) => ({
    key: m.key,
    text: m.text,
    citationIds: [...(m.citations ?? [])],
  }));
  const expectedEscalations = reference.expectedEscalations.map((x) => ({
    expectedEscalationId: x.id,
    channelId: x.channelId,
    required: x.required,
    whyText: x.whyText,
    dueAtMinutes: dueAtMinutes(index, x.byTime),
    discrepancyIds: [...(x.discrepancyIds ?? [])],
    citationIds: [...(x.citations ?? [])],
  }));
  const teachingNotes = reference.teachingNoteRefs.map((t) => ({
    teachingNoteId: t.id,
    anchor: t.anchor,
    title: t.title,
    summaryText: t.summaryText,
    citationIds: [...t.citations],
  }));

  const cited = new Set<string>([
    ...discrepancies.flatMap((d) => d.citationIds),
    ...entries.flatMap((e) => [...e.citationIds, ...(e.mechanismOfHarm?.citationIds ?? [])]),
    ...rationaleMenu.flatMap((m) => m.citationIds),
    ...expectedEscalations.flatMap((x) => x.citationIds),
    ...teachingNotes.flatMap((t) => t.citationIds),
  ]);

  return {
    caseId: index.caseId,
    t0Iso: index.t0Iso,
    events,
    discrepancies,
    actionEntries: entries,
    defaultBandForUnlisted: reference.actionSets.defaultBandForUnlisted,
    rationaleMenu,
    expectedEscalations,
    hints: reference.hints.map((h) => ({
      hintId: h.id,
      targetDiscrepancyId: h.targetDiscrepancyId,
      nudgeText: h.nudge.text,
      directedText: h.directed.text,
      revealSourceText: h.revealSource.text,
      revealSourceRef: h.revealSource.sourceRef,
    })),
    actualUse: reference.actualUseState.map((u) => ({
      actualUseId: u.id,
      medKey: medKeyOf(u),
      regimenId: u.regimenId ?? null,
      status: u.status,
      detailText: u.detailText,
      knowability: {
        mark: u.knowability.mark,
        knowableVia: [...(u.knowability.knowableVia ?? [])],
      },
      lastTakenTime: u.lastTakenTime ?? null,
    })),
    teachingNotes,
    citations: compiled.citations.citations.filter((c) => cited.has(c.id)),
    // The reducer refuses every action after the signature, so it is the log's last entry.
    signature: {
      atMinutes: state.signedAtMinutes,
      seq: log.length - 1,
      artifacts: state.workspace,
    },
  };
}
