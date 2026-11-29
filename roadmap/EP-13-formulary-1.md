---
ep: 13
title: "Formulary wave 1a: C01's medicines, the common OTC set and the package groundwork (D-DATA-001, D-DATA-004)"
size: M
model: claude-opus-5-5
effort: max
status: done
---

# EP-13 — Formulary wave 1

**Size:** M · **Type:** content · **Core/Stretch:** core ·
**Depends on:** EP-9 (Content schema v0 + validator core), EP-6 (Clinical governance specs), EP-7 (Discrepancy taxonomy v1) · **Blocks:** EP-14 (Case C01 exemplar + review), EP-13a (Formulary wave 1b)

> **Split at pickup (2026-11-28, the owner's choice; D-ROAD-004).** Wave 1 as written below
> proved about three M sessions: 70–90 entries, each flagged one citing a Tier-A source opened
> in the session, each look-alike partner an entry of its own, each new source a row in
> CITATION-POLICY §7 and the registry. It became three M rows. **EP-13 (this brief), wave 1a:**
> C01's medicines, the common OTC set and the package groundwork (version 0.1.0, the authoring
> conventions, the flags table and its checks, the review record); the owner's sign-off of
> record v1 unblocks EP-14. **EP-13a, wave 1b:** the high-alert set (anticoagulants, insulins
> with U-500, sulfonylureas, methadone) with their look-alike partners; record v2. **EP-13b,
> wave 1c:** the rest of the roster set (the levodopa set, clozapine, ART, prednisone, the
> metoprolol pair with a fictional brand, PPIs, furosemide, potassium, TMP-SMX, statins,
> ezetimibe); record v3; the three waves together aim at the 70–90 band. EP-13a and EP-13b head
> the R2 table, before EP-20 (the owner's choice): C01 contains no high-alert medicine, and the
> hazard set is first needed by the R2 case rows. EP-33 now depends on EP-13b. The original
> text below stands as wave 1's plan; **In scope**, **Out of scope** and **Verification** are
> cut to wave 1a after it.

## Context

Authors the first wave of the curated synthetic formulary (D-DATA-001): ~70–90 roster-critical
entries covering the planned 11-case roster, C01's needs first. Real generic names, original
descriptions, no bundled external terminology; RxNorm consulted read-only during authoring. The
formulary is its own versioned content package (D-DATA-004; integrator resolution I-2: a
content directory, not an npm package); cases reference formulary IDs, never free-text names.
Entry fields follow the EP-9 schema; flags cite Tier-A sources per the EP-6 format. Roster and
hazard requirements: [appendices/clinical-model.md](appendices/clinical-model.md) §2. Assumes
OQ-5 (150–250 treated as a target band; wave 1 is ~70–90 regardless of the ruling).

## Safety & policy preconditions

- Synthetic-only content: real **generic names** are in scope by decision (D-DATA-001); brand
  names are fictional originals only, screened per the EP-10 convention; pill descriptions are
  authored text, never copied monograph text.
- Clinical sign-off (D-EXEC-003): high-alert / time-critical / LASA flags and monitoring notes
  are clinical content — **owner sign-off gate below; this brief is not done without it.**
- Harm language (D-SCOR-003): monitoring notes use plausible-consequence phrasing; any number
  carries a citation ref (harm-language lint applies).
- Leak prevention: authoring references consulted online; nothing proprietary or login-gated
  copied into the repo (I-15 pointer/archive procedure via EP-6 policy).
- Licensing/attribution (D-DATA-006): formulary content is CC BY 4.0; SPDX headers per EP-9;
  cited sources get registry pointer rows where applicable.
- Accessibility (D-UX-004): `pillAppearanceText` (nonvisual text descriptor) authored for every
  entry — this is the D-UX-004 nonvisual pill cue.
- Security baseline (D-SEC-001): n/a beyond standing rules.

## In scope

1. `content/formulary/` package: package meta (formularyVersion, schemaVersion) + ~70–90
   entries. Priority order: C01's medications first, then the roster hazard set.
2. Per entry (EP-9 schema): id, genericName, class, forms/strengths (+ concentrationNote where
   it matters — U-500 vs U-100 insulin), combinationComponents, lasaPartners (bidirectional),
   highAlert, timeCritical, monitoringNotes (cited), pillAppearanceText, brandNamesFictional,
   narrowTherapeuticIndex.
3. Cover the roster's hazard set: levodopa/carbidopa (+ entacapone, IR vs CR), U-500 + U-100
   insulins (aspart), apixaban + warfarin, methadone, clozapine, bictegravir/FTC/TAF,
   prednisone, glipizide/glimepiride (LASA pair with tall-man flags), metoprolol
   succinate/tartrate + fictional brand, omeprazole/pantoprazole, furosemide, levothyroxine,
   amlodipine, HCTZ, ezetimibe, statins, TMP-SMX, plus C01's remaining meds and common OTC
   (ibuprofen, naproxen, calcium/vitamin D, potassium supplement).
4. Tier-A citation (version + access date) for every highAlert, timeCritical, LASA, and
   monitoring-note flag: ISMP high-alert list, ISMP Confused Drug Names, DailyMed/FDA labels,
   etc., in the EP-6 YAML format.
5. `validate --all` green, including LASA bidirectionality (via INV-REF checks as shipped;
   anything deferred to EP-20 noted).
6. Prepare the owner-review package: a flags summary table (entry → flags → citation) and the
   EP-6 review-record template pre-filled to "ready-for-review".

## Out of scope

- Entries beyond the roster-critical set / padding toward the 150 floor → EP-33 (OQ-5).
- Case bundles that consume the formulary → EP-14 and later case EPs.
- Any schema field change → EP-9's package + a logged decision.

## Owner checkpoints

- **Owner sign-off gate (explicit):** the owner reviews the clinical flags and monitoring notes
  and signs a versioned, dated **public review record** for the formulary package (EP-6
  template; "physician-reviewed (single reviewer)"). **Agent work stops at "ready-for-review";
  this brief is NOT done until the signed public review record is committed** beside the
  package. *(judgement — owner)*

## Verification / acceptance

- `validate --all` green; entry count in the 70–90 band; every flag row has ≥1 Tier-A citation
  (scripted check over the YAML, or validator warn-count = 0 for citation-presence).
- Every entry has non-empty pillAppearanceText.
- No real brand name anywhere (denylist check); fictional brands screened.
- The signed public review record exists with disposition, date, and versions *(judgement —
  owner signs)*.
- `main` runnable, CI green.

## Handoff

Standard fields, plus: entry inventory vs the roster's needs (any gaps named for EP-33); the
review-record status — if sign-off is pending, the handoff states **"ready-for-review; awaiting
owner sign-off; EP not done"** and lists exactly what the owner must read.

## Wave 1a — this session's cut (2026-11-28)

**In scope.**

1. The split recorded: this brief's front matter and pickup note; `roadmap/README.md`'s dated
   note, the EP-13 row renamed, EP-13a and EP-13b at the head of R2 with brief notes carrying
   the original items above, EP-33 depending on EP-13b, a "From EP-13" note under EP-14.
2. Sources opened this session: the ISMP List of Confused Drug Names (still June 2024) and the
   ISMP high-alert list (still 2024, MS5760) re-opened; RxNorm (RxNav) for every strength;
   DailyMed labels for each narrow-therapeutic-index flag and monitoring note.
3. `content/formulary/` at 0.1.0: 21 entries — C01's medicines (levothyroxine, amlodipine,
   ibuprofen, calcium carbonate with vitamin D3 and its two components), the common OTC set
   (acetaminophen, aspirin, naproxen), background medicines for an adult general-medicine
   admission (lisinopril, losartan, hydrochlorothiazide, atorvastatin, metformin, cephalexin,
   doxycycline) and the look-alike partners these need (liothyronine, amiloride, hydralazine,
   hydroxyzine, metronidazole); 11 citation records; manifest, README, CHANGELOG.
4. Pointer rows for the five new DailyMed source keys in CITATION-POLICY §7 and REGISTRY.md, the
   RxNorm terminology row, the ISMP access date refreshed, the §8 log line.
5. Tooling: `pnpm content:flags [--write]` writes `content/formulary/FLAGS.md` (the review
   table) and checks look-alike bidirectionality and each flag's Tier-A source family, run in
   CI's content stage; the content CLI validates the package's `review-record.yaml`; tests.
6. The owner-review package (`FLAGS.md` and the review record's draft) and the owner's sign-off;
   the handoff `docs/handoffs/EP-13.md`.

**Out of scope.** The high-alert set (EP-13a) and the rest of the roster set (EP-13b); fictional
brand coinages (none is needed before C02's metoprolol, EP-13b); INV-REF-002 inside the
validator (EP-20; `content:flags` checks bidirectionality meanwhile); padding toward the
150–250 band (EP-33); any schema field change.

**Design (technical calls, logged here; D-EXEC-003 reversible).**

- The two placeholder entries stay: the exemplar bundle, its three golden snapshots and nine
  engine test files resolve them. They remain excluded from compile and from `FLAGS.md` and the
  review. `formularyVersion` 0.1.0 sits inside the exemplar's range (0.0.1 to below 1.0.0).
- Look-alike partners: only ISMP-listed partners that are entries in this version, on both
  sides; a partner not yet present is named in a comment atop the entry file (never a brand),
  and the wave that adds it declares the pair. Tall man letters wherever the list prints them.
  Partners brought in now are the ones a general-medicine admission plausibly holds; lamotrigine,
  atomoxetine, acetazolamide, hydroxychloroquine, hydromorphone and hydroxyurea wait.
- One citation record per claim (CITATION-POLICY §1): one per ISMP look-alike group, one per
  label statement. Flags cite at entry level; `content:flags` maps each flag to its source
  family by source key.
- Strengths from RxNorm's clinical drug names; salt and release forms in the strength text where
  the schema's `form` list has no slot; calcium as salt weight with elemental calcium, vitamin
  D3 as micrograms with units, each with a `concentrationNote`.
- Pill appearance describes the formulary's fictional products (shape, colour, coating, at most
  the strength as an imprint), never a real imprint code; the levothyroxine labels opened show
  strength colours differ between labelers (one labeler's 125 mcg tablet is gray), so no entry
  claims a shared real-world colour code.
- Monitoring notes only where wave 1a's teaching needs them (levothyroxine, the NSAIDs,
  acetaminophen, metformin), each citing its label.
- The formulary's review record is validated like a case's: bundle id and schema version are
  errors, a package version the record does not certify only warns (a wave in progress runs
  ahead of its record), a `returned` disposition warns, `sourcesVerified` must resolve.
- `FLAGS.md` is generated and kept out of prettier, compared as text in CI like the golden
  snapshots.

**Owner checkpoints (wave 1a).** (1) The split and (2) the new rows' place — answered at pickup.
(3) The clinical review and sign-off of 0.1.0 (disposition, the sources opened, the public
credential line). (4) The root CHANGELOG wording (public text).

**Verification / acceptance (wave 1a).** `pnpm content:validate` with no error and no citation
warning on the formulary; `pnpm content:flags` passes (no one-sided pair; every flag and note
cites a Tier-A record of its family); every entry has `pillAppearanceText` (schema-required); no
real brand name (INV-SCOPE-001 on every entry); `pnpm verify` passes; the signed review record
validates *(judgement — owner signs)*. Hosted CI is the owner's push, as for EP-12c's commits.

## Parked → final-roadmap.md

Candidate distractor-entry list for OQ-5 padding (recorded, not authored) if identified.
*(EP-13: none parked; the ISMP partners still missing are named in the handoff and in EP-13b's
brief note.)*

> **Completion note (2026-11-28; claude-opus-5-5/max, as launched and as run; about 45 minutes
> of working time, 18:49 to the done-hash commit at about 19:35 EST, the owner's two rounds of
> answers included).**
>
> **What was done.** Wave 1 was split at pickup into three M rows: EP-13 (this, wave 1a),
> EP-13a and EP-13b heading R2. `medrecsim/content/formulary/` is now at 0.1.0:
>
> - 21 entries: C01's medicines, the common OTC set, background medicines for an admission,
>   and the ISMP look-alike partners they need.
> - 11 Tier-A citation records, all opened on 2026-11-28: the ISMP confused-names list and five
>   DailyMed labels; strengths were checked read-only against RxNorm.
> - Pointer rows in CITATION-POLICY §7 and the registry.
>
> `pnpm content:flags` writes the review table `FLAGS.md` and checks look-alike bidirectionality
> and each flag's Tier-A source family; it runs in CI's content stage. The content CLI validates
> the formulary's review record. The owner signed record v1, approved. `pnpm verify` passes (33
> files, 340 tests; golden 6 of 6); `pnpm content:validate` shows 0 errors and no citation
> warning. Full record: [docs/handoffs/EP-13.md](../docs/handoffs/EP-13.md).
>
> **Owner decisions.**
>
> | # | Decision | Owner's answer | Outcome |
> |---|---|---|---|
> | 1 | How to split EP-13 | Three M rows (recommended) | EP-13 wave 1a; EP-13a wave 1b; EP-13b wave 1c |
> | 2 | Where EP-13a and EP-13b go | Head of R2, before EP-20 (recommended) | R2 rows and brief notes; EP-33 depends on EP-13b |
> | 3 | Disposition of formulary 0.1.0 | Approved (recommended) | `content/formulary/review-record.yaml` v1 |
> | 4 | Sources the reviewer opened | All six documents (recommended) | `sourcesVerified` lists all eleven records |
> | 5 | The record's credential line | "physician" (recommended) | `reviewer.credential: physician` |
> | 6 | Public wording (CHANGELOG intro, Added and Content bullets, CLAIMS C3) | Apply all four (recommended) | Applied as shown (the old "None reviewed" Content bullet replaced; a now-redundant C3 clause dropped) |
>
> Commits run under the autopilot (crw D-22): the EP-13 commit `4ae3d4b` (the roadmap row's
> done hash), then the done-hash commit. The first attempt was blocked by the pre-commit
> gitleaks scan, a false positive on two prose drug lists (the generic-api-key rule read the
> "api" inside an antipsychotic's name as a key name). The lists were reworded, the hook was
> never bypassed, and EP-13b's note carries the warning. The push of `main` is the owner's;
> hosted CI first runs the new `content:flags` step then.
>
> **Routine choices** (logged in the handoff):
>
> - The placeholders kept for the exemplar.
> - Look-alike partners only when present in the package, on both sides, with missing partners
>   named in comments; tall man letters wherever the ISMP list prints them.
> - One citation record per claim; flags mapped to source families by source key.
> - Salt, release and unit forms written in the strength text.
> - Fictional pill appearances with no shared colour code claimed (labelers' levothyroxine
>   colours differ).
> - The formulary record validated like a case's, a version gap only warning.
> - `FLAGS.md` kept out of prettier.
> - No manual-changes section (nothing a learner sees changed).
>
> **For later sessions.** EP-14 is next in table order; its brief note lists the 21 entries C01
> may use and says that a missing one is a gap to report. EP-13a's and EP-13b's notes carry the
> rest of wave 1. Neither owner tasks nor messages to other projects arose.
