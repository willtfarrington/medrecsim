// SPDX-License-Identifier: MIT
/**
 * The golden harness (D-QA-001, D-DATA-003; architecture §6; EP-12c). An authored action script
 * is replayed through the engine on its compiled case and the run is snapshotted as
 * `{case, script, logHash, artifacts, subscores, debrief}`: the accepted-alternative regression,
 * where any diff is a change of scoring or debrief behaviour for the owner to review (OQ-8).
 *
 * A script is JSON, `{ "description": "...", "actions": [ ...LearnerAction, { "type": "sign" } ] }`:
 * the exact log, ending in the signature. Each action must be accepted; a refusal fails the run
 * with the action's position and the engine's error code, so a script never silently diverges.
 *
 * The snapshot is written by `stablePrettyJson`: object keys sorted by code point at every
 * level, arrays in order, `undefined` members dropped, two-space indent, LF line ends and a
 * trailing newline — the same text on every platform. `logHash` is the SHA-256 of the log's
 * `stableStringify`. Nothing machine-specific enters a snapshot (no paths, no clock, no
 * versions but the case's own). Test support: Node APIs are allowed here, never in the engine.
 */
import { createHash } from 'node:crypto';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runCompile } from '@medrecsim/content-tools/src/commands/compile.ts';
import { resolvePaths } from '@medrecsim/content-tools/src/workspace.ts';
import { isLearnerAction, type LearnerAction } from '../core/actions.ts';
import { stableStringify } from '../core/serialize.ts';
import { loadCompiledCase, type CompiledCase } from '../case-loader.ts';
import { createSession } from '../session.ts';

export const SCRIPT_SUFFIX = '.script.json';
export const SNAPSHOT_SUFFIX = '.snapshot.json';

export interface GoldenScript {
  readonly description: string;
  readonly actions: readonly LearnerAction[];
}

function compareCodePoints(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function pretty(value: unknown, indent: string): string {
  if (value === null || typeof value !== 'object') return stableStringify(value);
  const inner = `${indent}  `;
  if (Array.isArray(value)) {
    if (value.length === 0) return '[]';
    const items = value.map((v) => `${inner}${pretty(v === undefined ? null : v, inner)}`);
    return `[\n${items.join(',\n')}\n${indent}]`;
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record)
    .filter((k) => record[k] !== undefined)
    .sort(compareCodePoints);
  if (keys.length === 0) return '{}';
  const members = keys.map((k) => `${inner}${JSON.stringify(k)}: ${pretty(record[k], inner)}`);
  return `{\n${members.join(',\n')}\n${indent}}`;
}

/** Stable, human-diffable JSON: sorted keys, two-space indent, LF, trailing newline. */
export function stablePrettyJson(value: unknown): string {
  return `${pretty(value, '')}\n`;
}

/** Reads and checks a script file; throws naming the file and the first bad entry. */
export function readGoldenScript(file: string): GoldenScript {
  const raw: unknown = JSON.parse(readFileSync(file, 'utf8'));
  const r = raw as { description?: unknown; actions?: unknown };
  if (typeof r.description !== 'string' || r.description.length === 0)
    throw new Error(`${file}: a script needs a non-empty "description"`);
  if (!Array.isArray(r.actions) || r.actions.length === 0)
    throw new Error(`${file}: a script needs a non-empty "actions" list`);
  r.actions.forEach((a, i) => {
    if (!isLearnerAction(a)) throw new Error(`${file}: action ${i} is not a learner action`);
  });
  const actions = r.actions as LearnerAction[];
  const signs = actions.flatMap((a, i) => (a.type === 'sign' ? [i] : []));
  if (signs.length !== 1 || signs[0] !== actions.length - 1)
    throw new Error(`${file}: a script ends with its one { "type": "sign" }`);
  return { description: r.description, actions };
}

/** Replays a script on a fresh session of the case and returns its snapshot object. */
export function runGoldenScript(
  compiled: CompiledCase,
  name: string,
  script: GoldenScript,
): Record<string, unknown> {
  const session = createSession({ case: compiled, appVersion: '0.0.0-golden' });
  script.actions.forEach((action, i) => {
    const r = action.type === 'sign' ? session.sign() : session.dispatch(action);
    if (!r.ok)
      throw new Error(
        `${name}: action ${i} (${action.type}) refused: ${r.error.code} — ${r.error.message}`,
      );
  });
  const debrief = session.getDebrief();
  if (!debrief.available) throw new Error(`${name}: the case did not sign`);
  const log = session.getLog();
  return {
    case: { id: compiled.case.id, contentVersion: compiled.case.contentVersion },
    script: { name, actionCount: log.length },
    logHash: `sha256:${createHash('sha256').update(stableStringify(log), 'utf8').digest('hex')}`,
    artifacts: session.getState().workspace,
    subscores: debrief.subscores,
    debrief: debrief.debrief,
  };
}

export interface GoldenCaseDir {
  readonly caseId: string;
  readonly dir: string;
  /** Script names (file name without the suffix), sorted. */
  readonly scripts: readonly string[];
  /** Snapshot names (file name without the suffix), sorted. */
  readonly snapshots: readonly string[];
}

/** A case id, `cNN-<slug>` (the schema's CaseId pattern). */
const CASE_ID_RE = /^c\d{2}-[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** The case folders under the golden root: each is named by its case id; nothing else counts. */
export function goldenCaseDirs(root: string): GoldenCaseDir[] {
  return readdirSync(root, { withFileTypes: true })
    .filter((e) => e.isDirectory() && CASE_ID_RE.test(e.name))
    .map((e) => e.name)
    .sort(compareCodePoints)
    .map((caseId) => {
      const dir = join(root, caseId);
      const files = readdirSync(dir).sort(compareCodePoints);
      const named = (suffix: string) =>
        files.filter((f) => f.endsWith(suffix)).map((f) => f.slice(0, -suffix.length));
      return { caseId, dir, scripts: named(SCRIPT_SUFFIX), snapshots: named(SNAPSHOT_SUFFIX) };
    });
}

/** Compiles every bundle (drafts included) once and loads the named case, cloned per call. */
export function compiledCaseLoader(): (caseId: string) => CompiledCase {
  const out = mkdtempSync(join(tmpdir(), 'medrecsim-golden-'));
  const chunks = new Map<string, unknown>();
  try {
    const r = runCompile(resolvePaths(), { out, includeDrafts: true, format: 'pretty' });
    if (!r.ok) throw new Error(`the bundles did not compile:\n${r.output}`);
    for (const f of readdirSync(join(out, 'cases'))) {
      if (f.endsWith('.json'))
        chunks.set(
          f.slice(0, -'.json'.length),
          JSON.parse(readFileSync(join(out, 'cases', f), 'utf8')),
        );
    }
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
  return (caseId) => {
    const chunk = chunks.get(caseId);
    if (chunk === undefined) throw new Error(`no compiled case ${caseId} for its golden folder`);
    return loadCompiledCase(structuredClone(chunk));
  };
}
