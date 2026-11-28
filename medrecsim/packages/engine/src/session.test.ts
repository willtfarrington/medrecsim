// SPDX-License-Identifier: MIT
/**
 * The API seam (architecture §2): the D-WF-004 gate behind canSign / sign (EP-12a; the gate's
 * own cases are in core/signature.test.ts) and getDebrief, which yields the subscores after
 * signature (EP-12b; their bands are in scoring/*.test.ts).
 */
import { describe, expect, it } from 'vitest';
import { stableStringify } from './core/serialize.ts';
import { createSession, restoreSession } from './session.ts';
import { exemplarCase } from './test-support/exemplar.ts';
import { APP_VERSION, codeOf, must, newSession, run } from './test-support/session.ts';

describe('createSession seam', () => {
  it('exposes getState, getView, dispatch, canSign, sign, getDebrief, serialize (+ getLog, subscribe)', () => {
    const s = newSession();
    for (const member of [
      'getState',
      'getView',
      'dispatch',
      'canSign',
      'sign',
      'getDebrief',
      'serialize',
      'getLog',
      'subscribe',
    ] as const) {
      expect(typeof s[member], member).toBe('function');
    }
    expect(s.caseId).toBe('c00-exemplar-scaffold');
  });

  it('signs through the seam once the gate passes; getDebrief then yields the subscores', () => {
    const s = newSession();
    expect(s.getDebrief()).toEqual({
      available: false,
      reason: 'not-signed',
      message: 'the case is not signed',
    });
    expect(codeOf(s.dispatch({ type: 'sign' }))).toBe('sign-via-seam');
    // Nothing seen and nothing logged: D-WF-004 has nothing to refuse (no forced time-out,
    // no minimum work — the subscores show what was left unexamined).
    expect(s.canSign()).toEqual({ ready: true, blocking: [] });
    expect(codeOf(s.sign())).toBe('ok');
    expect(s.getState().signedAtMinutes).toBe(0);
    expect(s.getLog()).toEqual([{ type: 'sign' }]);
    const d = s.getDebrief();
    if (!d.available) throw new Error('expected the subscores after signature');
    const none = { met: 0, partiallyMet: 0, notMet: 0, counted: 0, notScored: 0 };
    expect(d.subscores.informationSeeking.coverage.tally).toEqual({
      ...none,
      notMet: 2,
      counted: 2,
    });
    expect(d.subscores.informationSeeking.sufficiency.tally).toEqual({
      ...none,
      notMet: 2,
      counted: 2,
    });
    expect(d.subscores.informationSeeking.prioritization.tally).toEqual(none);
    expect(d.subscores.discrepancyDetection.standard.tally).toEqual({
      ...none,
      notMet: 2,
      counted: 2,
    });
    expect(d.subscores.discrepancyDetection.critical.tally).toEqual(none);
    // EP-12d: no line, no required escalation, nothing logged or seen; the irreducibly
    // uncertain tablet has no history line, so it is listed and not counted (D-SCOR-006).
    expect(d.subscores.actionSafety.actionLines.tally).toEqual(none);
    const u = d.subscores.uncertaintyAndEscalation;
    expect(u.requiredEscalations.tally).toEqual(none);
    expect(u.falseCertainty.tally).toEqual({ ...none, notScored: 1 });
    expect(u.resolvableDiscrepancies.tally).toEqual(none);
    expect(d.subscores.documentationQuality.completeness.tally).toEqual(none);
    expect(d.subscores.documentationQuality.rationaleMatch.tally).toEqual(none);
    expect(s.getDebrief()).toBe(d);
  });

  it('scores a replayed or restored log exactly as the session that wrote it', () => {
    const s = newSession();
    run(
      s,
      { type: 'open-source', sourceId: 'src-interview' },
      { type: 'ask', treeId: 'dlg-patient', nodeId: 'q-open' },
      {
        type: 'action-list/set',
        entry: {
          medKey: 'rx:rx-placeholder-beta',
          action: 'continue',
          rationaleKey: 'rat-verified-two-sources',
        },
      },
    );
    must(s.sign());
    const replayed = createSession({
      case: exemplarCase(),
      appVersion: APP_VERSION,
      log: s.getLog(),
    });
    expect(stableStringify(replayed.getDebrief())).toBe(stableStringify(s.getDebrief()));
    const restored = restoreSession({
      case: exemplarCase(),
      appVersion: APP_VERSION,
      envelope: JSON.parse(JSON.stringify(s.serialize())),
    });
    if (restored.kind !== 'restored') throw new Error(restored.message);
    expect(stableStringify(restored.session.getDebrief())).toBe(stableStringify(s.getDebrief()));
  });

  it('a signed log (replayed) freezes the session and yields the debrief', () => {
    const s = createSession({
      case: exemplarCase(),
      appVersion: APP_VERSION,
      log: [{ type: 'open-source', sourceId: 'src-interview' }, { type: 'sign' }],
    });
    expect(s.getState().signedAtMinutes).toBe(0);
    expect(s.getView().signed).toBe(true);
    expect(s.getView().signedAtIso).toBe('2026-01-15T19:30:00Z');
    expect(s.canSign()).toMatchObject({ ready: false, blocking: [{ code: 'already-signed' }] });
    expect(codeOf(s.sign())).toBe('session-signed');
    expect(codeOf(s.dispatch({ type: 'open-source', sourceId: 'src-ehr-list' }))).toBe(
      'session-signed',
    );
    expect(s.getDebrief()).toMatchObject({ available: true });
  });

  it('throws on a starting log that does not replay (restoreSession maps this to a discard)', () => {
    expect(() =>
      createSession({
        case: exemplarCase(),
        appVersion: APP_VERSION,
        log: [{ type: 'ask', treeId: 'x', nodeId: 'y' }],
      }),
    ).toThrow(/unknown-dialogue-node/);
  });

  it('notifies subscribers after successful dispatches only, and unsubscribes', () => {
    const s = newSession();
    let calls = 0;
    const off = s.subscribe(() => calls++);
    s.dispatch({ type: 'open-source', sourceId: 'src-bogus' });
    expect(calls).toBe(0);
    run(s, { type: 'open-source', sourceId: 'src-interview' });
    expect(calls).toBe(1);
    off();
    run(s, { type: 'open-source', sourceId: 'src-ehr-list' });
    expect(calls).toBe(1);
  });

  it('getLog returns a copy; the log equals appliedActions', () => {
    const s = newSession();
    run(s, { type: 'open-source', sourceId: 'src-interview' });
    const log = s.getLog();
    (log as unknown[]).push({ type: 'sign' });
    expect(s.getLog()).toHaveLength(1);
    expect(s.getState().appliedActions).toBe(1);
  });
});
