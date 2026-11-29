// SPDX-License-Identifier: MIT
/** The formulary review table and its checks (EP-13): the real package, then synthetic breakage. */
import { describe, expect, it } from 'vitest';
import type { CitationRecord, FormularyEntry } from '@medrecsim/schema';
import { flagProblems, flagRows, runFlags } from './commands/flags.ts';
import { resolvePaths } from './workspace.ts';

const rec = (id: string, source: string, tier: CitationRecord['tier'] = 'A'): CitationRecord => ({
  id,
  claim: 'A synthetic claim.',
  source,
  publisher: 'Synthetic publisher',
  title: 'Synthetic title',
  'version-or-date': '2026',
  url: 'https://example.invalid/synthetic',
  accessed: '2026-11-28',
  tier,
  notes: '',
});

const entry = (id: string, over: Partial<FormularyEntry> = {}): FormularyEntry => ({
  schemaVersion: '0.1',
  id,
  genericName: `${id} (synthetic)`,
  class: 'synthetic class',
  forms: [{ form: 'tablet', strengths: ['1 mg'] }],
  lasaPartners: [],
  highAlert: false,
  timeCritical: false,
  narrowTherapeuticIndex: false,
  monitoringNotes: [],
  pillAppearanceText: 'Round synthetic tablet.',
  brandNamesFictional: [],
  ...over,
});

const records = [
  rec('cit-cdn-2024', 'ISMP-CONFUSED-NAMES-2024'),
  rec('cit-ha-2024', 'ISMP-HIGH-ALERT-ACUTE-2024'),
  rec('cit-def-2011', 'ISMP-TIMELY-ADMIN-2011'),
  rec('cit-label-2026', 'DAILYMED-SYNTHETIC-2026'),
  rec('cit-summary-2026', 'SYNTHETIC-SUMMARY', 'D'),
];

describe('pnpm content:flags on the real package', () => {
  it('finds FLAGS.md current and no problem', () => {
    const r = runFlags(resolvePaths(), { write: false });
    expect(r.ok, r.output).toBe(true);
  });
});

describe('flag checks (synthetic)', () => {
  it('passes a well-cited package', () => {
    const entries = [
      entry('rx-a', { lasaPartners: ['rx-b'], tallManName: 'rxA', citations: ['cit-cdn-2024'] }),
      entry('rx-b', { lasaPartners: ['rx-a'], citations: ['cit-cdn-2024'] }),
      entry('rx-c', { highAlert: true, citations: ['cit-ha-2024'] }),
      entry('rx-d', { timeCritical: true, citations: ['cit-def-2011', 'cit-label-2026'] }),
      entry('rx-e', {
        narrowTherapeuticIndex: true,
        citations: ['cit-label-2026'],
        monitoringNotes: [{ text: 'Synthetic note.', citations: ['cit-label-2026'] }],
      }),
    ];
    expect(flagProblems(entries, records)).toEqual([]);
    expect(flagRows(entries, records).map((r) => `${r.entryId} ${r.flag}`)).toEqual([
      'rx-a look-alike partners',
      'rx-a tall man letters',
      'rx-b look-alike partners',
      'rx-c high-alert',
      'rx-d time-critical',
      'rx-e narrow therapeutic index',
      'rx-e monitoring note 1',
    ]);
  });

  it('names a one-sided pair, a flag outside its source family and a Tier-D-only note', () => {
    const entries = [
      entry('rx-a', { lasaPartners: ['rx-b'], citations: ['cit-cdn-2024'] }),
      entry('rx-b'),
      entry('rx-c', { highAlert: true, citations: ['cit-label-2026'] }),
      entry('rx-d', { timeCritical: true, citations: ['cit-label-2026'] }),
      entry('rx-e', {
        monitoringNotes: [{ text: 'Synthetic note.', citations: ['cit-summary-2026'] }],
      }),
      entry('rx-f', { tallManName: 'rxF', placeholder: true }),
    ];
    expect(flagProblems(entries, records)).toEqual([
      'rx-a: look-alike partner rx-b does not list rx-a back',
      'rx-c: high-alert cites no Tier-A record from the ISMP high-alert list',
      'rx-d: time-critical cites no Tier-A time-critical definition',
      'rx-e: monitoring note 1 cites no Tier-A record',
    ]);
  });
});
