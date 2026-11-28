// SPDX-License-Identifier: MIT
/**
 * @medrecsim/engine — the pure, headless simulation engine (D-ARCH-006; EP-11 engine core).
 *
 * Invariants this package always satisfies (architecture §2):
 * - zero DOM or Node dependencies (tsconfig `lib` is ES2023 only, `types` empty; the
 *   determinism lint rule forbids browser and platform globals);
 * - no wall clock, randomness, or async anywhere in the reducer — simulated time is state;
 * - state is a fold over the append-only action log (event sourcing); the log is persisted,
 *   never derived state;
 * - pre-signature views cannot name a reference-layer type (evidence-only TypeScript project
 *   `tsconfig.evidence.json`, proven by `scripts/check-layer-separation.mjs`);
 * - post-T0 actions never overwrite the reconstructed pre-admission state (D-MED-002);
 * - the case is signed only through the D-WF-004 gate (`checkSignature`, EP-12a);
 * - the subscores are per-item tallies with no composite number (D-SCOR-001), read only through
 *   `getDebrief()` after signature, with the debrief data beside them (D-PED-002).
 *
 * The signature gate and hint recording are EP-12a; the subscores are EP-12b (information
 * seeking, detection) and EP-12d (action safety, uncertainty & escalation, documentation
 * quality); the debrief data — the event log derived from the action log and its joins against
 * the reference layer — is EP-12c, behind the same seam.
 */

export const ENGINE_PACKAGE = '@medrecsim/engine';

export { ENGINE_STATE_VERSION } from './core/state.ts';
export type {
  AskedRecord,
  EscalationOutcome,
  EscalationRecord,
  ExaminedRecord,
  FiredEvent,
  HintRecord,
  RevealRecord,
  RevealVia,
  ScheduledEvent,
  ScheduledEventKind,
  SessionState,
  SourceRecord,
  Workspace,
} from './core/state.ts';
export { ESCALATION_OUTCOMES, initialState, visibleMedications } from './core/state.ts';

export type {
  AdmissionActionEntry,
  AdmissionActionInput,
  Confidence,
  DiscrepancyClassification,
  DiscrepancyEntry,
  DiscrepancyResolution,
  HintTier,
  HistoryEntry,
  HistoryEntryInput,
  LearnerAction,
  LearnerActionType,
  MedKey,
} from './core/actions.ts';
export {
  ADMISSION_ACTION_TYPES,
  CONFIDENCE_LEVELS,
  HINT_TIERS,
  LEARNER_ACTION_TYPES,
  RECONSTRUCTION_ACTION_TYPES,
  isLearnerAction,
  medKeyOf,
} from './core/actions.ts';

export { shownTiers } from './core/hints.ts';
export { SIGNATURE_BLOCK_CODES, checkSignature } from './core/signature.ts';

export type {
  ActionBand,
  ActionSafety,
  ActionSafetyItem,
  CompletenessItem,
  CoverageItem,
  DetectionItem,
  DiscrepancyDetection,
  DisplayTier,
  DocumentationQuality,
  FalseCertaintyItem,
  InformationSeeking,
  ItemGroup,
  ItemOutcome,
  PathProgress,
  PrioritizationItem,
  RationaleMatchItem,
  ReasonCode,
  RequiredEscalationItem,
  ResolvableDiscrepancyItem,
  ScoreItem,
  Subscores,
  SufficiencyItem,
  Tally,
  UncertaintyAndEscalation,
} from './scoring/types.ts';
export { DISPLAY_TIERS, ITEM_OUTCOMES, REASON_CODES } from './scoring/types.ts';

export type {
  ActionEntryCard,
  ActualUseCard,
  ArtifactExaminedEvent,
  CitationRecord,
  DebriefData,
  DebriefEvent,
  DebriefEventKind,
  DiscrepancyDebrief,
  EscalationAwaitedEvent,
  EscalationInitiatedEvent,
  EscalationResponseEvent,
  EscalationRetryAvailableEvent,
  EscalationWindowOpensEvent,
  ExpectedEscalationCard,
  HintCard,
  HintShownEvent,
  InvolvedAllergyClaim,
  InvolvedClaim,
  LoggedMinute,
  PathMinute,
  PathTiming,
  QuestionAskedEvent,
  RationaleMenuCard,
  Revealed,
  SignatureRecord,
  SignedEvent,
  SourceAvailableEvent,
  SourceOpenedEvent,
  TeachingNoteCard,
  UnitTiming,
  WorkspaceChange,
  WorkspaceEditedEvent,
} from './debrief/types.ts';
export { DEBRIEF_EVENT_KINDS } from './debrief/types.ts';

export type { EngineError, EngineErrorCode, Result } from './core/errors.ts';
export { ENGINE_ERROR_CODES } from './core/errors.ts';

export type { EvidenceIndex, IndexedNode, MedicationRef } from './core/evidence-index.ts';
export { EvidenceIndexError, buildEvidenceIndex } from './core/evidence-index.ts';

export type { ReduceContext } from './core/context.ts';
export type { ReplayResult, ReduceOptions } from './core/reduce.ts';
export { reduce, replay } from './core/reduce.ts';

export type { WindowStatus } from './core/clock.ts';
export { channelWindowAt, isoAt } from './core/clock.ts';

export type {
  AllergyClaimView,
  ArtifactView,
  ClaimView,
  ClockView,
  DialogueNodeView,
  DialogueTreeView,
  EscalationAttemptView,
  EscalationChannelView,
  LearnerMenus,
  RationaleOption,
  RevealView,
  SessionView,
  SourceStatus,
  SourceView,
  TimelineEntryView,
  WorkspaceView,
} from './core/view.ts';
export { projectView } from './core/view.ts';

export { stableStringify } from './core/serialize.ts';

export type {
  ClearResult,
  EnvelopeCheck,
  EnvelopeExpectation,
  EnvelopeMismatch,
  LoadResult,
  PersistenceAdapter,
  SaveResult,
  SessionEnvelope,
  StorageLike,
} from './core/persistence.ts';
export { DEFAULT_NAMESPACE, checkEnvelope, createPersistenceAdapter } from './core/persistence.ts';

export {
  DAY_MINUTES,
  WEEKDAY_TOKENS,
  formatEpochMsAsIso,
  localClockOf,
  parseIsoToEpochMs,
} from './core/time.ts';
export type { WeekdayToken } from './core/time.ts';

export type { CaseLoadErrorCode, CompiledCase } from './case-loader.ts';
export { CASE_LOAD_ERROR_CODES, CaseLoadError, loadCompiledCase } from './case-loader.ts';

export type {
  CreateSessionOptions,
  DebriefResult,
  RestoreResult,
  RestoreSessionOptions,
  Session,
  SignatureBlock,
  SignatureBlockCode,
  SignatureCheck,
} from './session.ts';
export { createSession, restoreSession } from './session.ts';
