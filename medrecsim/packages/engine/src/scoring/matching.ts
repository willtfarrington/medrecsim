// SPDX-License-Identifier: MIT
/**
 * Which discrepancy-log entry stands for which authored discrepancy at signature, and when each
 * discrepancy was first logged (EP-12b; the technical call EP-12a handed on, logged in the
 * EP-12b brief).
 *
 * Matching is per medication: an entry and a discrepancy pair only when they name the same
 * medication. Within one medication, entries whose classification the discrepancy accepts pair
 * first, as many as possible (augmenting paths, discrepancies in authored order and entries in
 * log order, so the result is deterministic); discrepancies still unpaired then take the
 * medication's remaining entries in log order. An entry stands for one discrepancy at most; an
 * entry left over is an extra line, which no detection item counts (thoroughness is never
 * penalized). A discrepancy whose `involves` names no medication cannot be logged yet (a log
 * entry needs a medication key; the post-EP-19 re-plan).
 *
 * The find: the first `discrepancy/set` in the log that names the discrepancy's medication with
 * an entry id not matched, at signature, to another of that medication's discrepancies. A
 * medication with one discrepancy keeps its first find through a remove and a re-log; with
 * several, each find is timed by its own entry. The index is a position in the log, as a hint's
 * `seq` is, so D-SCOR-004 (2) compares the two directly.
 */
import type { Discrepancy } from '@medrecsim/schema/reference';
import {
  medKeyOf,
  type DiscrepancyEntry,
  type LearnerAction,
  type MedKey,
} from '../core/actions.ts';

export interface DiscrepancyMatch {
  readonly discrepancy: Discrepancy;
  /** The medication the discrepancy is about; null when it names none (not loggable yet). */
  readonly medKey: MedKey | null;
  readonly entry: DiscrepancyEntry | null;
  /** The entry's classification is one the discrepancy accepts. */
  readonly accepted: boolean;
  /** Log index of the first find; null when no entry stands for the discrepancy. */
  readonly foundAtSeq: number | null;
}

/** The discrepancy's own (type, mechanism) or one of its `acceptedClassifications`, exactly. */
export function isAcceptedClassification(d: Discrepancy, entry: DiscrepancyEntry): boolean {
  const c = entry.classification;
  if (c === null) return false;
  if (c.type === d.type && c.mechanism === d.mechanism) return true;
  return (d.acceptedClassifications ?? []).some(
    (a) => a.type === c.type && a.mechanism === c.mechanism,
  );
}

/** Pairs entries with discrepancies of one medication; returns discrepancy index → entry index. */
function pairWithinMedication(
  discrepancies: readonly Discrepancy[],
  entries: readonly DiscrepancyEntry[],
  ds: readonly number[],
  es: readonly number[],
): Map<number, number> {
  const ownerOf = new Map<number, number>(); // entry index → discrepancy index
  const accepts = (di: number, ej: number) =>
    isAcceptedClassification(discrepancies[di] as Discrepancy, entries[ej] as DiscrepancyEntry);
  // Kuhn's augmenting paths: the most accepted pairs, deterministically.
  const augment = (di: number, seen: Set<number>): boolean => {
    for (const ej of es) {
      if (seen.has(ej) || !accepts(di, ej)) continue;
      seen.add(ej);
      const owner = ownerOf.get(ej);
      if (owner === undefined || augment(owner, seen)) {
        ownerOf.set(ej, di);
        return true;
      }
    }
    return false;
  };
  for (const di of ds) augment(di, new Set());
  const paired = new Set(ownerOf.values());
  const free = es.filter((ej) => !ownerOf.has(ej));
  for (const di of ds) {
    if (paired.has(di)) continue;
    const ej = free.shift();
    if (ej === undefined) break;
    ownerOf.set(ej, di);
  }
  const out = new Map<number, number>();
  for (const [ej, di] of ownerOf) out.set(di, ej);
  return out;
}

export function matchDiscrepancies(
  discrepancies: readonly Discrepancy[],
  entries: readonly DiscrepancyEntry[],
  log: readonly LearnerAction[],
): DiscrepancyMatch[] {
  const medOf = discrepancies.map((d) => medKeyOf(d.involves));
  const byMed = new Map<MedKey, { ds: number[]; es: number[] }>();
  const bucket = (medKey: MedKey) => {
    let b = byMed.get(medKey);
    if (b === undefined) {
      b = { ds: [], es: [] };
      byMed.set(medKey, b);
    }
    return b;
  };
  medOf.forEach((medKey, di) => {
    if (medKey !== null) bucket(medKey).ds.push(di);
  });
  entries.forEach((e, ej) => {
    if (byMed.has(e.medKey)) bucket(e.medKey).es.push(ej);
  });

  const entryOf = new Map<number, number>(); // discrepancy index → entry index
  for (const { ds, es } of byMed.values()) {
    for (const [di, ej] of pairWithinMedication(discrepancies, entries, ds, es))
      entryOf.set(di, ej);
  }

  return discrepancies.map((discrepancy, di): DiscrepancyMatch => {
    const medKey = medOf[di] ?? null;
    const ej = entryOf.get(di);
    const entry = ej === undefined ? null : (entries[ej] ?? null);
    if (medKey === null || entry === null)
      return { discrepancy, medKey, entry: null, accepted: false, foundAtSeq: null };
    // Entry ids that stand for this medication's other discrepancies are not this one's find.
    const others = new Set<string>();
    for (const [dk, ek] of entryOf) {
      if (dk !== di && medOf[dk] === medKey) others.add((entries[ek] as DiscrepancyEntry).entryId);
    }
    const foundAtSeq = log.findIndex(
      (a) =>
        a.type === 'discrepancy/set' && a.entry.medKey === medKey && !others.has(a.entry.entryId),
    );
    return {
      discrepancy,
      medKey,
      entry,
      accepted: isAcceptedClassification(discrepancy, entry),
      foundAtSeq: foundAtSeq < 0 ? null : foundAtSeq,
    };
  });
}
