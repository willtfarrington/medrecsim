// SPDX-License-Identifier: MIT
/**
 * The subscores at signature (D-SCOR-001; D-SCOR-004, D-SCOR-005; EP-12b). A pure function of
 * the reference layer, the folded state and the log — the same log always scores the same. It
 * reads the reference layer, so it lives outside the engine's evidence-only project, behind the
 * seam: `getDebrief()` is its only caller, after signature.
 */
import type { ReferenceDocument } from '@medrecsim/schema/reference';
import type { LearnerAction } from '../core/actions.ts';
import type { SessionState } from '../core/state.ts';
import { evidenceAccess } from './access.ts';
import { scoreDetection } from './detection.ts';
import { scoreInformationSeeking } from './information-seeking.ts';
import { matchDiscrepancies } from './matching.ts';
import type { Subscores } from './types.ts';

export interface ScoringInput {
  readonly reference: ReferenceDocument;
  /** The signed state: every access, hint and workspace line in it came before signature. */
  readonly state: SessionState;
  /** The applied log; a `discrepancy/set`'s position in it times the find (D-SCOR-004 (2)). */
  readonly log: readonly LearnerAction[];
}

export function scoreSession(input: ScoringInput): Subscores {
  const { reference, state, log } = input;
  const access = evidenceAccess(state);
  const matches = matchDiscrepancies(reference.discrepancies, state.workspace.discrepancyLog, log);
  return {
    informationSeeking: scoreInformationSeeking(reference, access),
    discrepancyDetection: scoreDetection(reference, matches, state.hints),
  };
}
