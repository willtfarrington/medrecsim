// SPDX-License-Identifier: MIT
/**
 * The debrief data (D-PED-002; clinical-model §4 "Debrief data contract"; EP-12c): what EP-24's
 * evidence-timeline debrief renders, in both its views (the accessible table and the SVG
 * timeline, D-UX-004), so that it never reaches around the seam.
 *
 * Two parts. The **event log** is derived by the engine from the action log, never authored:
 * every event carries the log position of the action it happened in (`seq`) and its simulated
 * minute, and minutes never decrease along the log. The **joins** are the authored reference
 * content the log is read against after signature: per discrepancy its reveal card and the
 * (earliest-knowable, accessed, logged) triple that is EP-24's overlay spine, the action-set
 * entries an action-safety item names, the expected escalations, the hints, the actual-use facts
 * with their knowability marks, the teaching notes, and every cited record resolved once
 * (D-RISK-003).
 *
 * Like the subscores, the debrief data carries tokens, ids, simulated minutes, log positions and
 * authored text only: no composite number and no clinical prose of the engine's own
 * (D-SCOR-001, D-SCOR-003). Times before T0 (a claim's event and documentation times, D-MED-002)
 * travel as the compiled ISO instants; minutes count from T0.
 */
import type { CitationsDocument } from '@medrecsim/schema/documents';
import type { DialogueTree } from '@medrecsim/schema/evidence';
import type {
  ActionKind,
  ActualUseStatus,
  ClaimStatus,
  Detectability,
  DiscrepancyType,
  EscalationChannel,
  KnowabilityMark,
  Mechanism,
  ResolutionExpectation,
  Reversibility,
  ScoringState,
  Severity,
  SourceType,
  TimeToHarm,
  Urgency,
} from '@medrecsim/schema/vocab';
import type {
  AdmissionActionEntry,
  DiscrepancyEntry,
  HintTier,
  HistoryEntry,
  MedKey,
} from '../core/actions.ts';
import type { RevealVia, Workspace } from '../core/state.ts';
import type { ActionBand, DisplayTier } from '../scoring/types.ts';

export type CitationRecord = CitationsDocument['citations'][number];

// ---- The event log ----

/** The claims and allergy claims an event revealed to the learner for the first time. */
export interface Revealed {
  readonly claimIds: readonly string[];
  readonly allergyClaimIds: readonly string[];
}

interface EventBase {
  /** The 0-based log position of the action the event happened in. */
  readonly seq: number;
  /** The simulated minute since T0 at which it happened. */
  readonly atMinutes: number;
}

/** A source opened (evidence access); `atMinutes` is after its access cost. */
export interface SourceOpenedEvent extends EventBase {
  readonly kind: 'source-opened';
  readonly sourceId: string;
  readonly sourceType: SourceType;
  readonly costMinutes: number;
  readonly revealed: Revealed;
}

/** A physical artifact examined; `atMinutes` is after its examination cost. */
export interface ArtifactExaminedEvent extends EventBase {
  readonly kind: 'artifact-examined';
  readonly artifactId: string;
  readonly sourceId: string;
  readonly costMinutes: number;
  readonly revealed: Revealed;
}

/** A dialogue question asked, with who answered and through which channel (D-CONS-002). */
export interface QuestionAskedEvent extends EventBase {
  readonly kind: 'question-asked';
  readonly treeId: string;
  readonly nodeId: string;
  readonly sourceId: string;
  readonly interlocutor: DialogueTree['interlocutor'];
  readonly viaInterpreter: DialogueTree['viaInterpreter'];
  /** The node's reliability modifier, or the tree's baseline when it has none. */
  readonly reliability: DialogueTree['baselineReliability'];
  readonly costMinutes: number;
  readonly revealed: Revealed;
}

/** An escalation initiated; initiating costs no simulated time (D-CLIN-002). */
export interface EscalationInitiatedEvent extends EventBase {
  readonly kind: 'escalation-initiated';
  readonly channelId: string;
  readonly channel: EscalationChannel;
  /** 1-based attempt on this channel. */
  readonly attempt: number;
  /** What the call met: an answer on its way, a voicemail, a busy line or a closed office. */
  readonly outcome: 'awaiting-response' | 'voicemail-left' | 'busy' | 'closed';
  /** The authored minutes until the response; null when no response is on its way. */
  readonly latencyMinutes: number | null;
  readonly respondsAtMinutes: number | null;
  readonly retryAfterMinutes: number | null;
  readonly nextOpensAtMinutes: number | null;
}

/** The learner waited for a pending escalation's response; `atMinutes` is when they began. */
export interface EscalationAwaitedEvent extends EventBase {
  readonly kind: 'escalation-awaited';
  readonly channelId: string;
  readonly attempt: number;
  readonly waitedMinutes: number;
}

interface FiredBase extends EventBase {
  /** The clock value at which the session crossed the authored instant (`atMinutes`). */
  readonly firedAtMinutes: number;
}

/** A time-gated source became available. */
export interface SourceAvailableEvent extends FiredBase {
  readonly kind: 'source-available';
  readonly sourceId: string;
}

/** An escalation's response arrived (received), with what it revealed. */
export interface EscalationResponseEvent extends FiredBase {
  readonly kind: 'escalation-response';
  readonly channelId: string;
  readonly attempt: number;
  readonly revealed: Revealed;
}

/** A busy channel's authored retry instant passed. */
export interface EscalationRetryAvailableEvent extends FiredBase {
  readonly kind: 'escalation-retry-available';
  readonly channelId: string;
  readonly attempt: number;
}

/** A closed channel's next window opened. */
export interface EscalationWindowOpensEvent extends FiredBase {
  readonly kind: 'escalation-window-opens';
  readonly channelId: string;
  readonly attempt: number;
}

/** How a workspace line changed; `before` is null when added, `after` null when removed. */
export type WorkspaceChange = 'added' | 'changed' | 'removed';

/** One line of one of the three learner artifacts edited (D-MED-004). */
export type WorkspaceEditedEvent = EventBase & { readonly kind: 'workspace-edited' } & (
    | {
        readonly artifact: 'working-history';
        readonly change: WorkspaceChange;
        readonly medKey: MedKey;
        readonly before: HistoryEntry | null;
        readonly after: HistoryEntry | null;
      }
    | {
        readonly artifact: 'discrepancy-log';
        readonly change: WorkspaceChange;
        readonly medKey: MedKey;
        readonly entryId: string;
        readonly before: DiscrepancyEntry | null;
        readonly after: DiscrepancyEntry | null;
      }
    | {
        readonly artifact: 'action-list';
        readonly change: WorkspaceChange;
        readonly medKey: MedKey;
        readonly before: AdmissionActionEntry | null;
        readonly after: AdmissionActionEntry | null;
      }
  );

/** One grade of a hint shown (D-PED-001): recorded, never score-subtracting. */
export interface HintShownEvent extends EventBase {
  readonly kind: 'hint-shown';
  readonly hintId: string;
  readonly tier: HintTier;
  readonly targetDiscrepancyId: string | null;
}

/** The terminal signature (D-WF-004). */
export interface SignedEvent extends EventBase {
  readonly kind: 'signed';
}

export type DebriefEvent =
  | SourceOpenedEvent
  | ArtifactExaminedEvent
  | QuestionAskedEvent
  | EscalationInitiatedEvent
  | EscalationAwaitedEvent
  | SourceAvailableEvent
  | EscalationResponseEvent
  | EscalationRetryAvailableEvent
  | EscalationWindowOpensEvent
  | WorkspaceEditedEvent
  | HintShownEvent
  | SignedEvent;

export type DebriefEventKind = DebriefEvent['kind'];

export const DEBRIEF_EVENT_KINDS: readonly DebriefEventKind[] = [
  'source-opened',
  'artifact-examined',
  'question-asked',
  'escalation-initiated',
  'escalation-awaited',
  'source-available',
  'escalation-response',
  'escalation-retry-available',
  'escalation-window-opens',
  'workspace-edited',
  'hint-shown',
  'signed',
];

// ---- Per discrepancy: the reveal card and the overlay spine ----

/** One evidence unit of a detectability path, when it was within reach and when accessed. */
export interface UnitTiming {
  /** The unit as the reference layer names it (`kind:id`). */
  readonly ref: string;
  /** The first minute it was within reach (D-PED-003); null when never. */
  readonly knowableAtMinutes: number | null;
  /** The learner's first access before signature; null when never. */
  readonly accessedAtMinutes: number | null;
}

export interface PathTiming {
  readonly detectability: Detectability;
  readonly units: readonly UnitTiming[];
  /** When every unit was within reach; null when one never was, or the path is `irreducible`. */
  readonly knowableAtMinutes: number | null;
  /** When the learner had accessed every unit; null when the path was never completed. */
  readonly completedAtMinutes: number | null;
}

/** A claim the discrepancy is between, with its dual timestamps (D-MED-002). */
export interface InvolvedClaim {
  readonly claimId: string;
  readonly sourceId: string;
  readonly claimStatus: ClaimStatus;
  /** When the asserted state was true (compiled ISO instant). */
  readonly eventTime: string;
  /** When the source recorded it (compiled ISO instant). */
  readonly documentationTime: string;
  readonly revealedAtMinutes: number | null;
  readonly revealedVia: RevealVia | null;
}

export interface InvolvedAllergyClaim {
  readonly allergyClaimId: string;
  readonly sourceId: string;
  readonly eventTime: string;
  readonly documentationTime: string;
  readonly revealedAtMinutes: number | null;
  readonly revealedVia: RevealVia | null;
}

/** A minute and the path that reached it. */
export interface PathMinute {
  readonly atMinutes: number;
  readonly pathIndex: number;
}

/** The first find: its minute and its log position. */
export interface LoggedMinute {
  readonly atMinutes: number;
  readonly seq: number;
}

export interface DiscrepancyDebrief {
  readonly discrepancyId: string;
  /** The reveal card's heading. */
  readonly title: string;
  /** The medication it involves; null when it names none (not loggable yet). */
  readonly medKey: MedKey | null;
  readonly type: DiscrepancyType;
  readonly mechanism: Mechanism;
  readonly secondaryMechanisms: readonly Mechanism[];
  readonly acceptedClassifications: readonly {
    readonly type: DiscrepancyType;
    readonly mechanism: Mechanism;
  }[];
  readonly urgency: Urgency;
  readonly severity: Severity;
  readonly reversibility: Reversibility;
  readonly timeToHarm: TimeToHarm;
  readonly tier: DisplayTier;
  readonly resolutionExpectation: {
    readonly kind: ResolutionExpectation;
    readonly detailText: string;
  };
  readonly scoring: ScoringState;
  readonly freezeNoteText: string | null;
  readonly teachingNoteId: string | null;
  readonly citationIds: readonly string[];
  readonly regimenId: string | null;
  readonly actualUseId: string | null;
  readonly claims: readonly InvolvedClaim[];
  readonly allergyClaims: readonly InvolvedAllergyClaim[];
  /** The learner's discrepancy-log entry that stands for it at signature; null when none. */
  readonly entryId: string | null;
  readonly paths: readonly PathTiming[];
  /** The overlay spine (D-PED-002): when it was knowable, accessed and logged. */
  readonly earliestKnowable: PathMinute | null;
  readonly accessed: PathMinute | null;
  readonly logged: LoggedMinute | null;
}

// ---- Joins against the authored reference layer ----

/** An authored action-set entry (D-SCOR-002); an action-safety item names these by id. */
export interface ActionEntryCard {
  readonly actionEntryId: string;
  readonly band: ActionBand;
  /** Its target's medication, or the one its discrepancy involves; null when neither names one. */
  readonly medKey: MedKey | null;
  readonly discrepancyId: string | null;
  readonly action: ActionKind;
  readonly rationaleKey: string | null;
  readonly rationaleText: string | null;
  /** A partially accepted entry's shortfall; null otherwise. */
  readonly shortfallText: string | null;
  /** An unsafe entry's mechanism of harm (the debrief's card); null otherwise. */
  readonly mechanismOfHarm: {
    readonly text: string;
    readonly inevitabilityAuthored: boolean;
    readonly citationIds: readonly string[];
  } | null;
  readonly citationIds: readonly string[];
  readonly scoring: ScoringState;
  readonly freezeNoteText: string | null;
}

export interface RationaleMenuCard {
  readonly key: string;
  readonly text: string;
  readonly citationIds: readonly string[];
}

export interface ExpectedEscalationCard {
  readonly expectedEscalationId: string;
  readonly channelId: string;
  readonly required: boolean;
  readonly whyText: string;
  /** The authored `byTime` in simulated minutes since T0; null when none. */
  readonly dueAtMinutes: number | null;
  readonly discrepancyIds: readonly string[];
  readonly citationIds: readonly string[];
}

export interface HintCard {
  readonly hintId: string;
  readonly targetDiscrepancyId: string;
  readonly nudgeText: string;
  readonly directedText: string;
  readonly revealSourceText: string;
  readonly revealSourceRef: string;
}

/** What the patient was really doing, and whether it could be known (the uncertainty rationale). */
export interface ActualUseCard {
  readonly actualUseId: string;
  readonly medKey: MedKey | null;
  readonly regimenId: string | null;
  readonly status: ActualUseStatus;
  readonly detailText: string;
  readonly knowability: {
    readonly mark: KnowabilityMark;
    readonly knowableVia: readonly string[];
  };
  /** Last dose before T0, when authored (compiled ISO instant). */
  readonly lastTakenTime: string | null;
}

export interface TeachingNoteCard {
  readonly teachingNoteId: string;
  readonly anchor: string;
  readonly title: string;
  readonly summaryText: string;
  readonly citationIds: readonly string[];
}

/** The terminal signature with the frozen artifacts (D-WF-004, D-MED-004). */
export interface SignatureRecord {
  readonly atMinutes: number;
  readonly seq: number;
  readonly artifacts: Workspace;
}

export interface DebriefData {
  readonly caseId: string;
  readonly t0Iso: string;
  readonly events: readonly DebriefEvent[];
  readonly discrepancies: readonly DiscrepancyDebrief[];
  readonly actionEntries: readonly ActionEntryCard[];
  readonly defaultBandForUnlisted: ActionBand;
  readonly rationaleMenu: readonly RationaleMenuCard[];
  readonly expectedEscalations: readonly ExpectedEscalationCard[];
  readonly hints: readonly HintCard[];
  readonly actualUse: readonly ActualUseCard[];
  readonly teachingNotes: readonly TeachingNoteCard[];
  /** Every citation record the cards above name, once, in `citations.yaml` order. */
  readonly citations: readonly CitationRecord[];
  readonly signature: SignatureRecord;
}
