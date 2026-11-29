# medrecsim roadmap

Master roadmap for building medrecsim v1: a client-only, fully synthetic, accessible
medication-reconciliation training simulation. Planned 2026-08-23 under the approved
[Planning Charter](charter.md); every design decision cited as `D-*` resolves in
[../DECISIONS.md](../DECISIONS.md). Roadmap planning drew on four specialist workstreams
(clinical/cases, technical architecture, UX/accessibility, governance/security) plus an
independent adversarial review; their integrated substance lives in [appendices/](appendices/).
From 2026-11-10 the phase tables follow the house style (D-ROAD-003): the header
`| # | Brief | Size | Depends on | Core | Done |`, a done cell `☑` and its backticked commit
hash, an open cell `☐`; the next brief is the first unchecked row in table order.

*(2026-11-25, the sweep, IN-1; the owner's choices, D-ROAD-004.)* The project is **active**,
EP-12 next. The rule block at the end of [../CLAUDE.md](../CLAUDE.md) is the current one
(`crw formalise`, the text around it kept). A brief is S (about 30 minutes of active work) or M
(about 45): an open L row is split at its pickup, as is any row that proves larger there. A
manual is owed: [docs/manual.md](../docs/manual.md) is a stub until **EP-19a** writes the first
manual after v0.1, and meanwhile each brief that changes what a user sees or does adds its
section to [docs/manual-changes.md](../docs/manual-changes.md).

*(2026-11-25, after the sweep's push, the owner's choice; D-ROAD-005.)* **EP-11a**, a
dependency refresh (Dependabot PRs #9 and #7 and the open alerts), now comes before EP-12, so
that the engine work starts on current tools.

*(2026-11-26, EP-11a, the owner's choice; D-ROAD-006.)* **EP-11b**, the move to the Node 26
LTS line with pnpm provisioned without Corepack, follows EP-11a and comes before EP-12: the
owner's machine moved to Node 26 on 2026-11-10, and the Node 24 pin no longer runs there.

*(2026-11-27, EP-12 split at pickup, the owner's choice; D-ROAD-004.)* EP-12 proved two to three
sessions of work and became three M rows: **EP-12a**, the signature gate, hint recording and
the owner's rulings on the scoring spec's open points (D-WF-005, D-SCOR-004); **EP-12b**, the
five subscores; **EP-12c**, the debrief data contract and the golden harness. Their brief
notes under the R1 table carry the original brief's items. EP-14, EP-18 and EP-24 now depend
on EP-12c.

*(2026-11-27, EP-12b split at pickup, the owner's choice; D-ROAD-004.)* EP-12b proved about
twice an M and became two M rows: **EP-12b**, the scoring frame with information seeking and
discrepancy detection; **EP-12d**, action safety, uncertainty & escalation and documentation
quality, placed before EP-12c (a row id takes one letter after its number, so table order, not
the letter, sets the order). EP-12c now depends on EP-12d. The owner's rulings on the points
D-SCOR-004 left open are **D-SCOR-005**.

*(2026-11-27, OT-1, the owner's choice; D-ROAD-007.)* **EP-11c**, the move to pnpm 12, now
comes before EP-12c, after EP-12d in the table: the owner keeps pnpm 12 as this PC's global
pnpm, where the project's pin (11.25.0 with `pmOnFail: error`) does not run without a scratch
install.

*(2026-11-28, EP-13 split at pickup, the owner's choice; D-ROAD-004.)* EP-13, formulary wave 1,
proved about three M sessions (70–90 entries, each flagged one citing a Tier-A source opened in
the session, each look-alike partner an entry of its own) and became three M rows: **EP-13**,
wave 1a, C01's medicines, the common OTC set and the package groundwork; **EP-13a**, wave 1b,
the high-alert set; **EP-13b**, wave 1c, the rest of the roster set. EP-13a and EP-13b head the
R2 table, before EP-20 (the owner's choice): C01 contains no high-alert medicine, and the hazard
set is first needed by the R2 case rows. EP-33 now depends on EP-13b.

**Repository audit at planning time (2026-08-23):** public skeleton only — a two-line README,
empty subdirectory READMEs, two commits, no license/CI/code. Everything below builds from zero.
The repo is public during construction by decision (D-RISK-001); EP-0 lands the hygiene floor
before anything else is pushed.

## How to use this roadmap

Each `EP-N-*.md` brief is **self-contained**: a session that has read `../CLAUDE.md` →
`../DECISIONS.md` → this file's phase table → that one brief can execute it without reading any
other brief. Hand one brief to one session. Execute respecting the dependency column, verify the
acceptance criteria, commit, then record the commit hash in the Done column here. Implementation
EPs leave `main` runnable and CI green; content EPs are not done until the owner's signed public
review record exists (D-EXEC-003). Sizes are S (about 30 minutes of active work) or M (about
45); an L row, planned before 2026-11-25, is split at its pickup (D-ROAD-004). There are **no
calendar dates by design** (D-RISK-006). New ideas discovered mid-EP go to
[final-roadmap.md](final-roadmap.md), never into a running EP (D-RISK-002).

Case reference states, scoring semantics, outward claims, licensing/naming, and anything listed
in D-EXEC-003 are **owner-only**; briefs mark these checkpoints explicitly. The twelve
integration questions in [appendices/open-questions.md](appendices/open-questions.md) were all
ruled on at roadmap approval (2026-08-23, recommendations accepted — recorded in DECISIONS.md);
`OQ-n` citations in briefs therefore reference settled rulings.

**Numbering note vs D-EXEC-004.** The ledger's "first three implementation sessions" (there
called EP-0 baseline / EP-1 toolchain / EP-2 schema+exemplar) map to this roadmap's **EP-0**
(baseline floor, with the rest of the R0 governance pack as EP-1–7), **EP-8** (toolchain), and
**EP-9 + EP-12 + EP-14** (schema, golden harness, exemplar case). The substance is unchanged;
only the numbering grew when governance and clinical-instrument work was sliced finer.

## R0 — Foundation & governance

Repo hygiene, security baseline, policy pack, and the clinical-governance instruments that all
content work depends on. Ends with the repo presentable and every gate instrument in place.

| # | Brief | Size | Depends on | Core | Done |
|---|-------|------|-----------|------|------|
| EP-0 | [Baseline floor: ignore/hooks/licenses](EP-0-baseline-floor.md) | S | — | core | ☑ `e537b11` |
| EP-1 | [GitHub security settings & baseline doc](EP-1-security-settings.md) | S | EP-0 | core | ☑ `5ba112f` |
| EP-2 | [Community & governance pack](EP-2-community-pack.md) | M | EP-0 | core | ☑ `80710ef` |
| EP-3 | [Name & identity screening spike](EP-3-name-screen.md) | S | — | core | ☑ `9ece0a1` |
| EP-4 | [Threat model, procedures & MIMIC gate](EP-4-threat-model.md) | M | EP-1 | core | ☑ `0773abd` |
| EP-5 | [Claims matrix, release criteria, changelog](EP-5-claims-criteria.md) | S | EP-2 | core | ☑ `f3a1e28` |
| EP-6 | [Clinical governance specs: citations & checklists](EP-6-clinical-governance.md) | S | — | core | ☑ `cb6a3dc` |
| EP-7 | [Discrepancy taxonomy v1](EP-7-taxonomy.md) | M | EP-6 | core | ☑ `7fa5940` |

## R1 — Vertical slice → v0.1

Toolchain, schema, engine, minimal accessible UI, and **one complete introductory case**
(C01 "Three Lists") playable end-to-end on GitHub Pages. Ends with tag `v0.1.0` and the first
manual (EP-19a, D-ROAD-004).

| # | Brief | Size | Depends on | Core | Done |
|---|-------|------|-----------|------|------|
| EP-8 | [Toolchain bootstrap + ADRs](EP-8-toolchain.md) | L | EP-0, EP-1 | core | ☑ `bee0acb` |
| EP-9 | [Content schema v0 + validator core](EP-9-schema.md) | L | EP-8, EP-7 | core | ☑ `19a8471` |
| EP-10 | [Visual identity & originality pack](EP-10-identity.md) | S | EP-3, EP-8 | core | ☑ `cc5c892` |
| EP-11 | [Engine core](EP-11-engine-core.md) | M | EP-9 | core | ☑ `40e37d8` |
| EP-11a | [Dependency refresh: Dependabot PRs #9 and #7 and the open alerts (D-ROAD-005)](EP-11a-dependency-refresh.md) | M | EP-8 | core | ☑ `05f782b` |
| EP-11b | [Node 26 LTS: the pin, engines and pnpm without Corepack (D-ROAD-006)](EP-11b-node-26-lts.md) | M | EP-11a | core | ☑ `54e632e` |
| EP-12a | [Signature gate, hint recording and the scoring rulings (D-WF-005, D-SCOR-004)](EP-12a-signature-gate-hints.md) | M | EP-11 | core | ☑ `8314aef` |
| EP-12b | [Scoring frame, information seeking and detection (D-SCOR-004, D-SCOR-005, D-PED-001)](EP-12b-subscores.md) | M | EP-12a | core | ☑ `3fd8970` |
| EP-12d | [Action safety, uncertainty & escalation, documentation quality (D-SCOR-004, D-SCOR-005, D-SCOR-006)](EP-12d-safety-uncertainty-documentation.md) | M | EP-12b | core | ☑ `48e84c8` |
| EP-11c | [pnpm 12: the pin, its provisioning and the PC's pnpm (D-ROAD-007)](EP-11c-pnpm-12.md) | M | EP-11b | core | ☑ `532dc42` |
| EP-12c | [Debrief data contract + golden harness (D-PED-002, D-QA-001, OQ-8)](EP-12c-debrief-data-golden-harness.md) | M | EP-12d | core | ☑ `1e66114` |
| EP-13 | [Formulary wave 1a: C01's medicines, the common OTC set and the package groundwork (D-DATA-001, D-DATA-004)](EP-13-formulary-1.md) | M | EP-9, EP-6, EP-7 | core | ☑ `4ae3d4b` |
| EP-14 | [Case C01 exemplar + review](EP-14-case-c01.md) | M | EP-12c, EP-13 | core | ☐ |
| EP-15 | [App shell & accessibility skeleton](EP-15-app-shell.md) | M | EP-8, EP-10 | core | ☐ |
| EP-16 | [Chart surfaces v1: chips & citing](EP-16-chart-surfaces.md) | M | EP-15, EP-9 | core | ☐ |
| EP-17 | [Interview v1](EP-17-interview.md) | M | EP-15, EP-11 | core | ☐ |
| EP-18 | [Workspace, signature & score views](EP-18-workspace.md) | L | EP-16, EP-17, EP-12c | core | ☐ |
| EP-19 | [Picker, pre-brief, about + v0.1 release](EP-19-v01-release.md) | M | EP-18, EP-14 | core | ☐ |
| EP-19a | First manual: v0.1's surfaces and the walkthrough (D-ROAD-004) | M | EP-19 | core | ☐ |

**Brief notes.**

- **EP-12b.** (Split from EP-12 at its pickup, 2026-11-27, the owner's choice; D-ROAD-004.) The
  five subscores inside the headless engine, computed behind the seam from the folded state and
  the reference layer, following [appendices/clinical-model.md](appendices/clinical-model.md) §4
  as the owner's rulings **D-SCOR-004** read it (scoring semantics are owner-only, D-EXEC-003:
  any further implementation-forced deviation pauses for an owner ruling). From the original
  EP-12 brief, verbatim: "Five subscores as transparent per-item tallies (met/partial/not-met,
  x-of-y + per-item rationale, ordinal display tiers — **no composite number anywhere, no
  cross-tier arithmetic**): a. Information seeking & prioritization: yield tags
  (critical/corroborating/low-yield), per-case sufficiency sets, coverage = critical units
  accessed pre-signature; prioritization = U3/U4-critical evidence before low-yield in sim-time
  order; **thoroughness never penalized**. b. Discrepancy detection: accepted-classification set
  per discrepancy; (urgency, severity) → standard/elevated/critical display-tier lookup; full =
  logged + accepted class pre-signature; partial = misclassified or post-reveal-hint; miss =
  absent. c. Action safety: pattern-match vs accepted/partiallyAccepted/unsafe sets; **unsafe
  never blocked in-sim** (D-SCOR-002), surfaced in debrief data with mechanism-of-harm; authored
  default band for unlisted actions. d. Uncertainty & escalation: required escalations met;
  **unnecessary escalation never penalized**; scored failures = false certainty on an
  irreducible item, or an unresolved discrepancy with neither escalation nor rationale;
  deferred-with-plan on a resolvable item = partial + pointer. e. Documentation quality:
  required-field completeness + rationale-menu match." and "reveal-tier finds score 'partially
  met — found with support'; hint use is **never score-subtracting** (D-PED-001)". Acceptance,
  verbatim: "Property tests: adding an unnecessary escalation never lowers any subscore; using
  hints never lowers any subscore; extra evidence access never lowers the info-seeking score.
  Unit tests per subscore band (met/partial/not-met) … No composite score derivable from the
  public API (test asserts absence). `main` runnable, CI green on both OSes." — with the hint and
  extra-evidence properties scoped as D-SCOR-004 (2) and (3) say. Out: the score UI (EP-18), the
  debrief data and the golden harness (EP-12c). **From EP-12a:** the subscores surface through
  `getDebrief()` after signature (the seam's only post-signature accessor; EP-12c adds the event
  log beside them). `state.hints` records (hint id, grade, minute, `seq`), `seq` being the
  `request-hint` action's log index, which orders a reveal-source hint against the first
  `discrepancy/set` for that medication in the same minute; the reference maps a hint id to its
  target discrepancy. The signature gate leaves no open log entry at signature (D-WF-005). An
  escalation unit counts as accessed when an attempt's response arrived before signature
  (`answeredAtMinutes`). Matching a log entry to an authored discrepancy (by medication, one entry
  per discrepancy, accepted classifications first) is the session's technical call, to log in
  its brief. A learner cannot yet log an allergy-record discrepancy (a log entry needs a
  medication key): no exemplar discrepancy is one; record it for the post-EP-19 re-plan.
- **EP-14.** **From EP-12c:** C01's golden scripts go in `medrecsim/tests/golden/<case-id>/` (the
  folder named by the case id, as `c00-exemplar-scaffold/` is): at least a full-credit, a
  hint-using and an unsafe-path `<name>.script.json`, each the exact action log ending in its one
  `sign`; `pnpm run golden` writes their snapshots on the first local run (CI never writes one),
  and the pull request ticks the template's golden flag for the owner's review (OQ-8). For
  scoring and the debrief to say anything, the bundle authors: `evidenceYield` tags (critical
  units feed coverage and prioritization, low-yield ones prioritization), at least one
  non-`irreducible` detectability path per discrepancy, accepted classifications, action sets with
  a default band and rationale keys on accepted and partially accepted entries, cited mechanisms
  of harm on unsafe entries, expected escalations (required with a `byTime` where timeliness is
  taught), one hint per target discrepancy, cited teaching notes, and actual-use knowability marks
  (an irreducibly uncertain fact gives a false-certainty item). The full readiness list is in
  [docs/handoffs/EP-12c.md](../docs/handoffs/EP-12c.md). **From EP-13:** C01 references
  formulary 0.1.0 (wave 1a), set `formularyVersionRange` to admit it, and uses only its 21
  entries: levothyroxine, liothyronine, amlodipine, amiloride, hydrochlorothiazide, hydralazine,
  hydroxyzine, lisinopril, losartan, atorvastatin, metformin, metronidazole, cephalexin,
  doxycycline, ibuprofen, naproxen, acetaminophen, aspirin, calcium carbonate, cholecalciferol
  and calcium carbonate with cholecalciferol. TMP-SMX, the other statins, the PPIs and
  metoprolol arrive with EP-13b in R2, so a C01 medicine outside the list is a gap to report, not
  to author (formulary content needs its own review). The entries, their flags and their notes
  are in `medrecsim/content/formulary/FLAGS.md`.
- **EP-18.** **From EP-12c:** `getDebrief()` returns `{available, subscores, debrief}`. The score
  views read `subscores` (five subscores of named `{items, tally}` groups, no composite);
  `debrief.actionEntries` resolves an action-safety item's `actionEntryIds` to the authored card
  with its citations (D-RISK-003), and `debrief.rationaleMenu` words the keys a rationale item
  names. The debrief data's shape is in [docs/handoffs/EP-12c.md](../docs/handoffs/EP-12c.md).
- **EP-19a.** (Added 2026-11-25 at the sweep, the owner's choice; D-ROAD-004.) Replace the stub
  [docs/manual.md](../docs/manual.md) with the first manual, describing v0.1 in the outline the
  stub holds: what it does; install and start; a chapter per surface v0.1 ships (by this table:
  the app shell, chart surfaces, interview, workspace with signature and score views, picker,
  pre-brief and about); when something goes wrong; and a walkthrough of the routes no real use
  has met, for the owner's first real use. Fold in the sections earlier briefs added to
  [docs/manual-changes.md](../docs/manual-changes.md), then empty that file to its header with a
  new `Since` line. `crw manual` builds the PDF to read it through; the PDF is never tracked.
  The manual is outward copy ([docs/CLAIMS.md](../docs/CLAIMS.md)): no claim without a row.
  Pictures beside it in `docs/` show synthetic data only, carry no metadata (D-UX-006) and are
  screened for paths, usernames and emails; the manual quotes no clinical teaching content
  beyond the reviewed case text the app shows (D-EXEC-003).

## R2 — Depth & breadth

The full seven-source evidence set, escalation channels, evidence-timeline debrief, and the
complete reviewed case roster (11 cases per the OQ-2 ruling) with the coverage matrix satisfied.

| # | Brief | Size | Depends on | Core | Done |
|---|-------|------|-----------|------|------|
| EP-13a | Formulary wave 1b: the high-alert set (D-DATA-001, D-ROAD-004) | M | EP-13 | core | ☐ |
| EP-13b | Formulary wave 1c: the rest of the roster set (D-DATA-001, D-ROAD-004) | M | EP-13a | core | ☐ |
| EP-20 | [Coverage tool + full invariant suite](EP-20-coverage-invariants.md) | S | EP-9 | core | ☐ |
| EP-21 | [Phone channel & escalations](EP-21-phone-escalations.md) | M | EP-18 | core | ☐ |
| EP-22 | [Artifact viewer & source voices](EP-22-artifacts.md) | M | EP-16 | core | ☐ |
| EP-23 | [Interview modes](EP-23-interview-modes.md) | M | EP-17, EP-21 | core | ☐ |
| EP-24 | [Evidence-timeline debrief](EP-24-debrief.md) | L | EP-18, EP-12c | core | ☐ |
| EP-25 | [Hints UI](EP-25-hints.md) | S | EP-18 | core | ☐ |
| EP-26 | [Cases C02 + C06](EP-26-cases-c02-c06.md) | M | EP-14, EP-21 | core | ☐ |
| EP-27 | [Cases C03 + C05](EP-27-cases-c03-c05.md) | M | EP-14, EP-21 | core | ☐ |
| EP-28 | [Cases C04 + C07](EP-28-cases-c04-c07.md) | M | EP-14, EP-21 | core | ☐ |
| EP-29 | [Case C08 — methadone/OUD](EP-29-case-c08.md) | L | EP-14, EP-21, EP-23 | core | ☐ |
| EP-30 | [Case C09 — ART restart gap](EP-30-case-c09.md) | L | EP-14, EP-21 | core | ☐ |
| EP-31 | [Case C10 — insulin/surrogate](EP-31-case-c10.md) | M | EP-14, EP-22, EP-23 | core | ☐ |
| EP-32 | [Case C11 — clozapine](EP-32-case-c11.md) | L | EP-14, EP-23 | core | ☐ |
| EP-33 | [Formulary wave 2](EP-33-formulary-2.md) | S | EP-13b | core | ☐ |
| EP-34 | [Content-at-scale: gating & migrations](EP-34-content-scale.md) | S | EP-20, ≥3 case EPs | core | ☐ |
| EP-35 | [Roster closure audit](EP-35-roster-closure.md) | S | EP-26–34 | core | ☐ |

**Brief notes.**

- **EP-13a.** (Split from EP-13 at its pickup, 2026-11-28, the owner's choice; D-ROAD-004.)
  Formulary wave 1b, the high-alert set, on the conventions and tooling wave 1a set (EP-13's
  brief, its handoff and `medrecsim/content/formulary/README.md`): warfarin and apixaban
  (anticoagulants), insulin regular U-500, insulin regular U-100 and insulin aspart U-100 (with a
  `concentrationNote` on the U-500 vs U-100 hazard), glipizide and glimepiride (the LASA pair
  with tall man letters) and the other partners the ISMP List of Confused Drug Names gives them
  (glyburide among them), methadone, and any further look-alike partner these need; warfarin's
  narrow therapeutic index cited from labeling. From the original EP-13 brief, verbatim: "Tier-A
  citation (version + access date) for every highAlert, timeCritical, LASA, and monitoring-note
  flag: ISMP high-alert list, ISMP Confused Drug Names, DailyMed/FDA labels, etc., in the EP-6
  YAML format." Every high-alert flag cites the current ISMP high-alert list (2024 edition,
  MS5760, at EP-13's access; re-open it). Bumps `formularyVersion` to 0.2.0 with a CHANGELOG
  entry; `pnpm content:validate` and `pnpm content:flags` green; the owner's sign-off gate
  produces review record v2 (`supersedes: 1`, the 0.1.0 record moved to
  `content/formulary/review-records/`). Not done until the signed record is committed.
- **EP-13b.** (Split from EP-13 at its pickup, 2026-11-28, the owner's choice; D-ROAD-004.)
  Formulary wave 1c, the rest of the roster set: carbidopa/levodopa IR and CR with entacapone
  (time-critical: the ISMP/CMS definition plus a Tier B/C Parkinson source, CITATION-POLICY §7's
  levodopa correction note), bictegravir/emtricitabine/tenofovir alafenamide with its
  components, prednisone (and prednisolone, its ISMP partner), metoprolol succinate and tartrate
  with one fictional brand (screened as NAME-SCREEN.md's fictional in-sim rule adapts: web,
  RDAP, a USPTO mirror query in class 005, and the ISMP list by eye for a new look-alike pair,
  CSR-05.4), omeprazole and pantoprazole, furosemide, potassium chloride, sulfamethoxazole/
  trimethoprim with its components, the other statins, ezetimibe, clozapine, and their look-alike
  partners.
  The three waves together aim at the original 70–90 band; any shortfall and the partners still
  missing (from wave 1a: lamotrigine, atomoxetine, acetazolamide, hydroxychloroquine,
  hydromorphone, hydroxyurea) are named for EP-33. Bumps to 0.3.0; review record v3; not done
  until the signed record is committed. **From EP-13:** the pre-commit gitleaks scan's
  generic-api-key rule reads the "api" inside the drug's name as a key name, so the name
  followed by a comma or colon and one long unbroken word (the slash-joined HIV combination
  did it) blocks the commit as a secret. Word around it (end a list with that drug, or follow
  it with "and"); never bypass the hook.
- **EP-24.** **From EP-12c:** the debrief data, `getDebrief().debrief`, is the evidence-timeline
  debrief's whole input, so neither timeline view reaches around the seam (D-UX-004): `events`
  (each with its action's log position `seq` and its simulated minute, minutes never decreasing;
  the kinds in `DEBRIEF_EVENT_KINDS`), `discrepancies` (the reveal card's authored fields, each
  path with every unit's knowable and accessed minute, the involved claims with their event and
  documentation times, and the overlay spine `earliestKnowable` / `accessed` / `logged`,
  D-PED-003), `actionEntries`, `rationaleMenu`, `expectedEscalations`, `hints`, `actualUse`,
  `teachingNotes`, `citations` (each record once) and `signature` (the frozen artifacts). Not in
  it yet: the reference regimen and replay checkpoints (OQ-7); a field added is a golden update
  for the owner's review. Shape and notes: [docs/handoffs/EP-12c.md](../docs/handoffs/EP-12c.md).

## R3 — Hardening → v1.0

| # | Brief | Size | Depends on | Core | Done |
|---|-------|------|-----------|------|------|
| EP-36 | [Accessibility gate hardening](EP-36-a11y-gate.md) | M | all UI EPs | core | ☐ |
| EP-37 | [Usability evaluation & remediation](EP-37-usability.md) | S | EP-36 | core | ☐ |
| EP-38 | [v1.0 release audit & sign-off](EP-38-v1-release.md) | M | everything | core | ☐ |

**Brief notes.**

- **EP-38.** **From IN-2 (2026-11-27, from the owner via prime; parked here at EP-12a, the
  owner's choice):** once v1.0 is released, make two screenshots for the owner's site on
  hupsim's precedent: landscape PNG, 2698x1429 px or larger at that ratio (1.888:1, so prime's
  1280x678 thumbnails pair), two distinct views a reader would want, each with a few-word
  caption and a one-sentence alt text. Show the real app where nothing on screen has a
  provenance, licence or privacy issue, otherwise a mock or smoke build on synthetic data —
  never patient, credentialed or personal records or a private project's name; medrecsim's own
  rules add synthetic content only, a screen for paths, usernames and e-mail addresses, and no
  image metadata (D-UX-006). Keep the files on this machine only, untracked in a folder the
  session names, never pushed; hand on to prime with their paths, captions and alt text (the
  owner decides there whether they go on the site). The real-or-mock call is put to the owner
  in that session.

## Critical path & parallelism

Critical path: EP-0 → EP-1 → EP-8 → EP-9 (fed by EP-6 → EP-7) → EP-11 → EP-12a, EP-12b, EP-12d,
EP-12c → EP-18 → EP-19
(which also requires EP-13 → EP-14, the reviewed exemplar case), then
EP-21/23/24 and the case wave → EP-35 → EP-36 → EP-38. Genuinely parallel lanes after EP-14:
UI EPs (21–25), case EPs (26–32, mutually independent), and formulary/tooling (13a, 13b, 33–34). The
schedule-shaping constraint is **owner review bandwidth**, not engineering: seven case EPs each
end at an owner sign-off gate, and the three sensitive L-cases (EP-29/30/32) should not be
scheduled back-to-back (risk R-1 in the [risk register](appendices/risk-register.md)).

Re-plan checkpoints: after EP-19 (v0.1 retrospective — resequence R2 if schema churn demands)
and after EP-35 (R3 entry — confirm gate readiness). Both are ordinary sessions using this file,
not separate EPs.

## v1.0 release criteria

The twelve-gate checklist in [appendices/governance-security.md](appendices/governance-security.md)
§7, instantiated as `docs/RELEASE-CRITERIA.md` at EP-5 and executed at EP-38. Summary: coverage
matrix satisfied · every case publicly reviewed with badges · WCAG 2.2 AA audit (automated +
manual keyboard + NVDA, zero open A/AA exceptions) · claim–evidence matrix clean · security
baseline re-verified · licenses/registry complete · screenshots leak-screened · usability pass
done · README accurate · full test pyramid green on both OSes with budgets met · governance
docs current · owner sign-off recorded in DECISIONS.md.

## Appendices (integrated specialist outputs — canonical specs the EPs implement)

- [appendices/clinical-model.md](appendices/clinical-model.md) — taxonomy value-sets, 11-case
  roster + coverage matrix, scoring/debrief spec, review checklists, citation tiers
- [appendices/architecture.md](appendices/architecture.md) — package layout, engine design,
  schema outlines, invariants, CI/test plan, ADR frames, versioning/migrations
- [appendices/ux-accessibility.md](appendices/ux-accessibility.md) — IA & screens, claim-chip
  interaction model, source voices, WCAG plan, originality checklist, usability protocol
- [appendices/governance-security.md](appendices/governance-security.md) — policy pack, security
  checklist, threat model, claims seed, name-screen results, MIMIC gate, release criteria
- [appendices/risk-register.md](appendices/risk-register.md) — consolidated risks with owner/
  trigger/mitigation/contingency
- [appendices/traceability.md](appendices/traceability.md) — requirement → decision → EP →
  acceptance mapping
- [appendices/spikes.md](appendices/spikes.md) — bounded evidence spikes with exit criteria
- [appendices/open-questions.md](appendices/open-questions.md) — the OQ ledger (OQ-1…12, all
  ruled on at roadmap approval 2026-08-23) plus the integrator-resolution table (I-1…17)

[final-roadmap.md](final-roadmap.md) holds the conditional v1.x/v2 branches (entry criteria, not
promises) and the parked-idea list.
