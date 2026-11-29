// SPDX-License-Identifier: MIT
/** The formulary package's review record (EP-13; REVIEW-RECORD-TEMPLATE.md §5), on synthetic input. */
import { describe, expect, it } from 'vitest';
import { SCHEMA_VERSION } from '../version.ts';
import { REVIEW_MODEL } from '../vocab/model.ts';
import type { ContentFile, FormularyInput, ValidationContext } from './types.ts';
import { validateFormulary } from './validate.ts';

const file = (name: string, data: unknown): ContentFile => ({
  name,
  path: `synthetic/${name}`,
  text: '# SPDX-License-Identifier: CC-BY-4.0\n',
  data,
});

const ctx: ValidationContext = {
  formulary: null,
  universe: null,
  citationRegistryKeys: new Set(['TJC-NPG-HAP-2026']),
  citationPolicyKeys: new Set(['TJC-NPG-HAP-2026']),
  expectedSpdx: 'CC-BY-4.0',
};

const record = {
  id: 'cit-synthetic-2026',
  claim: 'A synthetic claim.',
  source: 'TJC-NPG-HAP-2026',
  publisher: 'Synthetic publisher',
  title: 'Synthetic title',
  'version-or-date': '2026',
  url: 'https://example.invalid/synthetic',
  accessed: '2026-11-28',
  tier: 'A',
  notes: '',
};

const review = (over: Record<string, unknown> = {}) => ({
  recordVersion: 1,
  bundleId: 'synthetic-formulary',
  contentVersionReviewed: '0.1.0',
  schemaVersion: SCHEMA_VERSION,
  reviewDate: '2026-11-28',
  reviewModel: REVIEW_MODEL,
  reviewer: { role: 'project owner', credential: 'physician' },
  checklistVersions: { clinicalSelfReview: '1.0', stigmaSafety: '1.0', citationPolicy: '1.0' },
  disposition: 'approved',
  changesMade: [],
  frozenItems: [],
  sourcesVerified: ['cit-synthetic-2026'],
  findings: [],
  reReview: {
    triggers: ['annual', 'issue-report', 'clinical-semantics-migration'],
    dueBy: '2027-11-28',
    supersedes: null,
  },
  changelogRef: 'CHANGELOG.md#0.1.0',
  ...over,
});

const input = (formularyVersion: string, reviewData: unknown | null): FormularyInput => ({
  kind: 'formulary',
  dir: 'synthetic',
  manifest: file('formulary.yaml', {
    schemaVersion: SCHEMA_VERSION,
    id: 'synthetic-formulary',
    formularyVersion,
    title: 'Synthetic formulary',
  }),
  entries: [
    file('entries/rx-synthetic.yaml', {
      schemaVersion: SCHEMA_VERSION,
      id: 'rx-synthetic',
      genericName: 'SYNTHETIC (not a medication)',
      class: 'synthetic class',
      forms: [{ form: 'tablet', strengths: ['1 mg'] }],
      highAlert: false,
      timeCritical: false,
      narrowTherapeuticIndex: false,
      pillAppearanceText: 'Round synthetic tablet.',
    }),
  ],
  citations: file('citations.yaml', {
    schemaVersion: SCHEMA_VERSION,
    bundleId: 'synthetic-formulary',
    citations: [record],
  }),
  reviewRecord: reviewData === null ? null : file('review-record.yaml', reviewData),
});

const findingsOf = (i: FormularyInput) =>
  validateFormulary(i, ctx).findings.map((f) => `${f.severity} ${f.invariant} ${f.file}`);

describe('formulary review record (REVIEW-RECORD-TEMPLATE.md §5)', () => {
  it('is optional, and a matching record is clean (its sources count as cited)', () => {
    expect(findingsOf(input('0.1.0', null))).toEqual(['warning INV-CIT-001 citations.yaml']);
    expect(findingsOf(input('0.1.0', review()))).toEqual([]);
  });

  it('warns while a later wave runs ahead of the latest record', () => {
    expect(findingsOf(input('0.2.0', review()))).toEqual([
      'warning INV-META-001 review-record.yaml',
    ]);
  });

  it('rejects a record for another package, an unresolved source and a wrong review model', () => {
    expect(findingsOf(input('0.1.0', review({ bundleId: 'other-package' })))).toEqual([
      'error INV-META-001 review-record.yaml',
    ]);
    expect(findingsOf(input('0.1.0', review({ sourcesVerified: ['cit-missing-2026'] })))).toEqual([
      'error INV-CIT-001 review-record.yaml',
      'warning INV-CIT-001 citations.yaml',
    ]);
    expect(
      findingsOf(input('0.1.0', review({ reviewModel: 'expert panel' }))).some((f) =>
        f.startsWith('error'),
      ),
    ).toBe(true);
  });

  it('warns on a returned record', () => {
    expect(findingsOf(input('0.1.0', review({ disposition: 'returned' })))).toEqual([
      'warning INV-META-001 review-record.yaml',
    ]);
  });
});
