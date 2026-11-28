// SPDX-License-Identifier: MIT
/**
 * When each evidence unit was first within the learner's reach — the "earliest-knowable" of the
 * debrief's (earliest-knowable, accessed, logged) triple (D-PED-002; the owner's rule D-PED-003,
 * ruled at EP-12c). A rule about the case world, not about any learner's path:
 *
 * - a source, from T0, or from its authored `availableFrom` when time-gated;
 * - a dialogue question, an artifact or a with-source claim, from when its source is;
 * - an on-reveal claim or a wired allergy claim, from the earliest unit that reveals it;
 * - an escalation channel's answer, from the earliest it could arrive: a call at T0 plus the
 *   authored latency when the channel is open then, otherwise the next window opening plus the
 *   latency, or the authored voicemail callback, whichever is sooner.
 *
 * Access costs and question unlock order are not counted, so even the fastest learner reaches a
 * path a few minutes after it became knowable. A claim's event and documentation times
 * (D-MED-002) are display data beside the triple and place nothing here: the engine reveals a
 * claim whenever its unit is accessed, whatever its documentation time.
 */
import { channelWindowAt } from '../core/clock.ts';
import type { EvidenceIndex } from '../core/evidence-index.ts';

/** The smallest of the values that are not null; null when none is. */
export function earliestOf(values: readonly (number | null)[]): number | null {
  let out: number | null = null;
  for (const v of values) if (v !== null && (out === null || v < out)) out = v;
  return out;
}

/** The largest value, or null when any value is null (all of them are needed). */
export function latestOfAll(values: readonly (number | null)[]): number | null {
  let out: number | null = null;
  for (const v of values) {
    if (v === null) return null;
    if (out === null || v > out) out = v;
  }
  return out;
}

/** Returns, for an evidence ref (`kind:id`), the first minute since T0 it was within reach. */
export function knowableAtOf(index: EvidenceIndex): (ref: string) => number | null {
  const sourceAt = (sourceId: string): number | null =>
    index.sources.has(sourceId) ? Math.max(0, index.availableFromMinutes.get(sourceId) ?? 0) : null;

  const channelAt = (channelId: string): number | null => {
    const channel = index.channels.get(channelId);
    if (channel === undefined) return null;
    const window = channelWindowAt(index, channel, 0);
    if (window.open) return channel.latencyMinutes;
    const behaviour = channel.unansweredBehavior;
    return earliestOf([
      window.nextOpensAtMinutes === null
        ? null
        : window.nextOpensAtMinutes + channel.latencyMinutes,
      behaviour.kind === 'voicemail-callback' ? behaviour.callbackLatencyMinutes : null,
    ]);
  };

  const nodeAt = (nodeId: string): number | null =>
    earliestOf(
      [...index.nodes.values()]
        .filter((n) => n.node.id === nodeId)
        .map((n) => sourceAt(n.tree.sourceId)),
    );

  const artifactAt = (artifactId: string): number | null => {
    const artifact = index.artifacts.get(artifactId);
    return artifact === undefined ? null : sourceAt(artifact.sourceId);
  };

  const claimAt = (claimId: string): number | null => {
    const claim = index.claims.get(claimId);
    if (claim === undefined) return null;
    return earliestOf([
      claim.visibility === 'with-source' ? sourceAt(claim.sourceId) : null,
      ...[...index.nodes.values()]
        .filter((n) => n.node.revealsClaimIds.includes(claimId))
        .map((n) => sourceAt(n.tree.sourceId)),
      ...[...index.artifacts.values()]
        .filter((a) => a.labelClaims.includes(claimId))
        .map((a) => sourceAt(a.sourceId)),
      ...[...index.channels.values()]
        .filter((ch) => ch.responseContent.revealsClaimIds.includes(claimId))
        .map((ch) => channelAt(ch.id)),
    ]);
  };

  const allergyClaimAt = (allergyClaimId: string): number | null => {
    const claim = index.allergyClaims.get(allergyClaimId);
    if (claim === undefined) return null;
    return earliestOf([
      index.onRevealAllergyClaimIds.has(allergyClaimId) ? null : sourceAt(claim.sourceId),
      ...[...index.nodes.values()]
        .filter((n) => n.node.revealsAllergyClaimIds.includes(allergyClaimId))
        .map((n) => sourceAt(n.tree.sourceId)),
      ...[...index.channels.values()]
        .filter((ch) => ch.responseContent.revealsAllergyClaimIds.includes(allergyClaimId))
        .map((ch) => channelAt(ch.id)),
    ]);
  };

  return (ref) => {
    const colon = ref.indexOf(':');
    if (colon < 0) return null;
    const id = ref.slice(colon + 1);
    switch (ref.slice(0, colon)) {
      case 'source':
        return sourceAt(id);
      case 'claim':
        return claimAt(id);
      case 'allergy-claim':
        return allergyClaimAt(id);
      case 'dialogue-node':
        return nodeAt(id);
      case 'artifact':
        return artifactAt(id);
      case 'escalation-channel':
        return channelAt(id);
      default:
        return null;
    }
  };
}
