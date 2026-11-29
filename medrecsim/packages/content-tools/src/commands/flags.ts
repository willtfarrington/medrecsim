// SPDX-License-Identifier: MIT
/**
 * `flags [--write]` — the formulary's owner-review table (EP-13; CITATION-POLICY.md §4;
 * clinical self-review checklist §4, §5, §9, §10). `--write` rewrites
 * `content/formulary/FLAGS.md`; without it the command fails when that file is stale (CI).
 * Either way it checks the parsed package:
 *
 * - look-alike partners are declared on both sides (the wave check; the validator's own
 *   INV-REF-002 arrives with EP-20);
 * - every flag cites a Tier-A record of its source family: high-alert → the ISMP high-alert
 *   list; look-alike partners and tall man letters → the ISMP confused-names list;
 *   time-critical → the ISMP/CMS definition plus a drug-specific record (policy §3); narrow
 *   therapeutic index → any other Tier-A record;
 * - every monitoring note cites a Tier-A record.
 *
 * Placeholder entries (kept for the exemplar bundle) are left out of the table and the checks.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CitationRecord, FormularyEntry } from '@medrecsim/schema';
import { loadSharedPackages } from '../context.ts';
import type { Paths } from '../workspace.ts';

const isHighAlertList = (source: string) => source.startsWith('ISMP-HIGH-ALERT');
const isConfusedNamesList = (source: string) => source.startsWith('ISMP-CONFUSED-NAMES');
const isTimeCriticalDefinition = (source: string) =>
  source.startsWith('ISMP-TIMELY-ADMIN') || source.startsWith('CMS-SC-12-05');
const isListOrDefinition = (source: string) =>
  isHighAlertList(source) || isConfusedNamesList(source) || isTimeCriticalDefinition(source);

export interface FlagRow {
  entryId: string;
  flag: string;
  detail: string;
  citations: readonly CitationRecord[];
}

function recordsOf(ids: readonly string[] | undefined, byId: ReadonlyMap<string, CitationRecord>) {
  return (ids ?? []).flatMap((id) => {
    const r = byId.get(id);
    return r ? [r] : [];
  });
}

/** One row per flag and per monitoring note, each with the records it rests on. */
export function flagRows(
  entries: readonly FormularyEntry[],
  records: readonly CitationRecord[],
): FlagRow[] {
  const byId = new Map(records.map((r) => [r.id, r]));
  const rows: FlagRow[] = [];
  for (const e of [...entries].sort((a, b) => a.id.localeCompare(b.id))) {
    if (e.placeholder) continue;
    const cited = recordsOf(e.citations, byId);
    const pick = (keep: (source: string) => boolean) => cited.filter((r) => keep(r.source));
    const row = (flag: string, detail: string, citations: readonly CitationRecord[]) =>
      rows.push({ entryId: e.id, flag, detail, citations });
    if (e.highAlert) row('high-alert', '', pick(isHighAlertList));
    if (e.timeCritical)
      row(
        'time-critical',
        '',
        cited.filter(
          (r) =>
            isTimeCriticalDefinition(r.source) ||
            (!isHighAlertList(r.source) && !isConfusedNamesList(r.source)),
        ),
      );
    if (e.narrowTherapeuticIndex)
      row(
        'narrow therapeutic index',
        '',
        pick((s) => !isListOrDefinition(s)),
      );
    if (e.lasaPartners.length > 0)
      row('look-alike partners', e.lasaPartners.join(', '), pick(isConfusedNamesList));
    if (e.tallManName !== undefined)
      row('tall man letters', e.tallManName, pick(isConfusedNamesList));
    e.monitoringNotes.forEach((n, k) =>
      row(`monitoring note ${k + 1}`, n.text, recordsOf(n.citations, byId)),
    );
  }
  return rows;
}

/** Problems that fail the command; empty when the package passes. */
export function flagProblems(
  entries: readonly FormularyEntry[],
  records: readonly CitationRecord[],
): string[] {
  const problems: string[] = [];
  const shipped = entries.filter((e) => !e.placeholder);
  const byEntry = new Map(shipped.map((e) => [e.id, e]));
  for (const e of shipped)
    for (const p of e.lasaPartners) {
      const partner = byEntry.get(p);
      if (partner && !partner.lasaPartners.includes(e.id))
        problems.push(`${e.id}: look-alike partner ${p} does not list ${e.id} back`);
    }
  const tierA = (rs: readonly CitationRecord[]) => rs.some((r) => r.tier === 'A');
  for (const r of flagRows(shipped, records)) {
    const where = `${r.entryId}: ${r.flag}`;
    if (r.flag === 'time-critical') {
      const definition = r.citations.filter((c) => isTimeCriticalDefinition(c.source));
      const specific = r.citations.filter(
        (c) => !isTimeCriticalDefinition(c.source) && c.tier !== 'D',
      );
      if (!tierA(definition)) problems.push(`${where} cites no Tier-A time-critical definition`);
      if (specific.length === 0)
        problems.push(`${where} cites no drug-specific Tier A–C record (policy §3)`);
    } else if (!tierA(r.citations)) {
      const family =
        r.flag === 'high-alert'
          ? ' from the ISMP high-alert list'
          : r.flag === 'look-alike partners' || r.flag === 'tall man letters'
            ? ' from the ISMP confused-names list'
            : '';
      problems.push(`${where} cites no Tier-A record${family}`);
    }
  }
  return problems;
}

function cell(text: string): string {
  return text.replaceAll('|', '\\|').replaceAll(/\s+/g, ' ').trim();
}

export function renderFlags(
  manifest: { id: string; formularyVersion: string },
  entries: readonly FormularyEntry[],
  records: readonly CitationRecord[],
): string {
  const shipped = [...entries]
    .filter((e) => !e.placeholder)
    .sort((a, b) => a.id.localeCompare(b.id));
  const placeholders = entries.length - shipped.length;
  const rows = flagRows(shipped, records);
  const flagged = new Set(rows.map((r) => r.entryId));
  const plain = shipped.filter((e) => !flagged.has(e.id)).map((e) => e.id);
  const out: string[] = [
    '<!-- SPDX-License-Identifier: CC-BY-4.0 -->',
    '<!-- Generated by `pnpm content:flags --write` from content/formulary; do not edit by hand. -->',
    '',
    `# Formulary review table — ${manifest.id} ${manifest.formularyVersion}`,
    '',
    'What the owner reads before signing the formulary package’s public review record',
    '(docs/clinical/REVIEW-RECORD-TEMPLATE.md §5; clinical self-review checklist §4, §5, §9 and',
    '§10): every flag and monitoring note with the citation records it rests on, every entry’s',
    'pill appearance text (D-UX-004), and the records themselves. The flag columns are generated',
    'from the entries; `pnpm content:flags` fails when a look-alike pair is one-sided or a flag or',
    'note lacks a Tier-A record of its source family.',
    '',
    `${shipped.length} entries${placeholders > 0 ? `; the ${placeholders} placeholder entries kept for the exemplar bundle are left out` : ''}.`,
    '',
    '## Flags and monitoring notes',
    '',
    '| Entry | Flag | Detail | Citations (tier) |',
    '| --- | --- | --- | --- |',
    ...rows.map(
      (r) =>
        `| ${r.entryId} | ${r.flag} | ${cell(r.detail) || '—'} | ${r.citations.map((c) => `${c.id} (${c.tier})`).join('; ') || '—'} |`,
    ),
    '',
    '## Entries without flags or notes',
    '',
    plain.length > 0 ? plain.join(', ') + '.' : 'None.',
    '',
    '## Pill appearance (nonvisual cue, D-UX-004)',
    '',
    '| Entry | Generic name | Class | Pill appearance |',
    '| --- | --- | --- | --- |',
    ...shipped.map(
      (e) =>
        `| ${e.id} | ${cell(e.genericName)} | ${cell(e.class)} | ${cell(e.pillAppearanceText)} |`,
    ),
    '',
    '## Citation records',
    '',
    '| Id | Source | Tier | Version or date | Accessed | Claim |',
    '| --- | --- | --- | --- | --- | --- |',
    ...[...records]
      .sort((a, b) => a.id.localeCompare(b.id))
      .map(
        (r) =>
          `| ${r.id} | ${r.source} | ${r.tier} | ${cell(r['version-or-date'])} | ${r.accessed} | ${cell(r.claim)} |`,
      ),
    '',
  ];
  return out.join('\n');
}

export function runFlags(paths: Paths, opts: { write: boolean }): { output: string; ok: boolean } {
  const shared = loadSharedPackages(paths);
  const parsed = shared.parsedFormulary;
  if (!parsed) return { output: 'flags: formulary package missing or invalid', ok: false };
  const records = parsed.citations?.citations ?? [];
  const problems = flagProblems(parsed.entries, records);
  const text = renderFlags(parsed.manifest, parsed.entries, records);
  const file = join(paths.formularyDir, 'FLAGS.md');
  const lines: string[] = [];
  let fresh = true;
  if (opts.write) {
    writeFileSync(file, text);
    lines.push('flags: wrote content/formulary/FLAGS.md');
  } else if (!existsSync(file) || readFileSync(file, 'utf8') !== text) {
    fresh = false;
    lines.push('flags: content/formulary/FLAGS.md is stale — run `pnpm content:flags --write`');
  }
  const rowCount = flagRows(parsed.entries, records).length;
  lines.push(
    `flags: ${parsed.entries.filter((e) => !e.placeholder).length} entries, ${rowCount} flag and note rows, ${problems.length} problem(s)`,
    ...problems.map((p) => `  PROBLEM ${p}`),
  );
  return { output: lines.join('\n'), ok: problems.length === 0 && fresh };
}
