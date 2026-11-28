// SPDX-License-Identifier: MIT
/**
 * The subscores at signature (D-SCOR-001; D-SCOR-004, D-SCOR-005, D-SCOR-006; EP-12b, EP-12d).
 * A pure function of the reference layer, the evidence index, the folded state and the log —
 * the same log always scores the same. It reads the reference layer, so it lives outside the
 * engine's evidence-only project, behind the seam: `getDebrief()` is its only caller, after
 * signature.
 */
import type { ReferenceDocument } from '@medrecsim/schema/reference';
import type { LearnerAction } from '../core/actions.ts';
import type { EvidenceIndex } from '../core/evidence-index.ts';
import type { SessionState } from '../core/state.ts';
import { evidenceAccess } from './access.ts';
import { bandedEntries, matchActionLine, scoreActionSafety } from './action-safety.ts';
import { scoreDetection } from './detection.ts';
import { scoreDocumentation } from './documentation.ts';
import { scoreInformationSeeking } from './information-seeking.ts';
import { matchDiscrepancies } from './matching.ts';
import type { Subscores } from './types.ts';
import { scoreUncertainty } from './uncertainty.ts';

export interface ScoringInput {
  readonly reference: ReferenceDocument;
  /** The case's evidence index: the medications the learner saw, and T0 for `byTime`. */
  readonly index: EvidenceIndex;
  /** The signed state: every access, hint and workspace line in it came before signature. */
  readonly state: SessionState;
  /** The applied log; a `discrepancy/set`'s position in it times the find (D-SCOR-004 (2)). */
  readonly log: readonly LearnerAction[];
}

export function scoreSession(input: ScoringInput): Subscores {
  const { reference, index, state, log } = input;
  const access = evidenceAccess(state);
  const matches = matchDiscrepancies(reference.discrepancies, state.workspace.discrepancyLog, log);
  const banded = bandedEntries(reference);
  const lines = state.workspace.actionList.map((line) =>
    matchActionLine(line, banded, reference.actionSets.defaultBandForUnlisted),
  );
  return {
    informationSeeking: scoreInformationSeeking(reference, access),
    discrepancyDetection: scoreDetection(reference, matches, state.hints),
    actionSafety: scoreActionSafety(lines),
    uncertaintyAndEscalation: scoreUncertainty(reference, index, state, matches, access),
    documentationQuality: scoreDocumentation(reference, index, state, lines, matches),
  };
}
