// SPDX-License-Identifier: MIT
/**
 * The golden harness (D-QA-001; architecture §6; EP-12c): every `<name>.script.json` under a
 * case folder replays to its committed `<name>.snapshot.json`. A diff fails the run; CI never
 * writes a snapshot. `pnpm run golden --update` rewrites them, and a pull request that does so
 * ticks the template's golden flag for the owner's review (OQ-8): a snapshot change is a change
 * of scoring or debrief behaviour.
 */
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import {
  SNAPSHOT_SUFFIX,
  SCRIPT_SUFFIX,
  compiledCaseLoader,
  goldenCaseDirs,
  readGoldenScript,
  runGoldenScript,
  stablePrettyJson,
} from '../../packages/engine/src/test-support/golden.ts';

const cases = goldenCaseDirs(import.meta.dirname);
const load = compiledCaseLoader();

describe('the golden folders', () => {
  it('hold the exemplar with at least the three EP-12c scripts', () => {
    const exemplar = cases.find((c) => c.caseId === 'c00-exemplar-scaffold');
    expect(exemplar?.scripts).toEqual(
      expect.arrayContaining(['full-credit', 'hint-using', 'unsafe-path']),
    );
  });

  it('keep no snapshot without its script (delete an orphan with its script)', () => {
    for (const c of cases) {
      const orphans = c.snapshots.filter((s) => !c.scripts.includes(s));
      expect(orphans, `${c.caseId}: snapshots without a ${SCRIPT_SUFFIX}`).toEqual([]);
    }
  });
});

describe('the stable serializer', () => {
  it('sorts keys, keeps array order, drops undefined and ends with one newline', () => {
    const text = stablePrettyJson({ b: [2, { d: 1, c: undefined }], a: 'é', e: [] });
    expect(text).toBe(
      '{\n  "a": "é",\n  "b": [\n    2,\n    {\n      "d": 1\n    }\n  ],\n  "e": []\n}\n',
    );
  });
});

for (const c of cases) {
  describe(`golden case ${c.caseId}`, () => {
    for (const name of c.scripts) {
      it(`${name} replays to its snapshot`, async () => {
        const script = readGoldenScript(join(c.dir, `${name}${SCRIPT_SUFFIX}`));
        const snapshot = runGoldenScript(load(c.caseId), name, script);
        await expect(stablePrettyJson(snapshot)).toMatchFileSnapshot(
          join(c.dir, `${name}${SNAPSHOT_SUFFIX}`),
        );
      });
    }
  });
}
