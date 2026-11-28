// SPDX-License-Identifier: MIT
/** A group's tally: its items counted by outcome, nothing weighted (D-SCOR-001, D-SCOR-005 (3)). */
import type { ItemGroup, ItemOutcome, ReasonCode, Tally } from './types.ts';

/** An item's outcome with the reason codes that explain it. */
export function verdict(
  outcome: ItemOutcome,
  ...reasons: ReasonCode[]
): { outcome: ItemOutcome; reasons: readonly ReasonCode[] } {
  return { outcome, reasons };
}

export function tallyOf(items: readonly { readonly outcome: ItemOutcome }[]): Tally {
  let met = 0;
  let partiallyMet = 0;
  let notMet = 0;
  let notScored = 0;
  for (const item of items) {
    switch (item.outcome) {
      case 'met':
        met++;
        break;
      case 'partially-met':
        partiallyMet++;
        break;
      case 'not-met':
        notMet++;
        break;
      case 'not-scored':
        notScored++;
        break;
    }
  }
  return { met, partiallyMet, notMet, counted: met + partiallyMet + notMet, notScored };
}

export function groupOf<I extends { readonly outcome: ItemOutcome }>(
  items: readonly I[],
): ItemGroup<I> {
  return { items, tally: tallyOf(items) };
}
