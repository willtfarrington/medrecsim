# Changelog

All notable changes to medrecsim are recorded here. The format follows
[Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html), staying at `0.x` until the v1.0
release criteria in [docs/RELEASE-CRITERIA.md](docs/RELEASE-CRITERIA.md) pass.

Categories are the standard six (Added, Changed, Deprecated, Removed, Fixed, Security) plus a
project-specific **Content** category for clinical content: case bundles, formulary entries,
teaching notes, review records, content-schema versions, and freeze or resolution patches
under the contested-scoring procedure. Content entries name the bundle and schema versions
they refer to, because the app version, the content-schema version, and per-bundle content
versions are three separate streams.

Every release entry also records the outcome of the claim–evidence check
([docs/CLAIMS.md](docs/CLAIMS.md)) and the live case counts.

## [Unreleased]

Pre-release; under active construction; nothing here is validated. No tag exists yet. The
repository holds the R0 foundation and governance pack and the R1 toolchain bootstrap (a
hello-world application); the content schema (v0.1) and its validator exist; the visual
identity is defined as tokens and fonts; the simulation engine's core (case loading, clock,
evidence projection, dialogue, escalation primitives, action log, persistence) exists, with its
signature gate, hint recording, all five subscores and the debrief data, held in place by a
golden-case harness; the first formulary wave (21 entries) is written and physician-reviewed
(single reviewer); no case content has been written.

### Added

- Baseline floor: layered `.gitignore` with the private `.local/` zone first, LF policy,
  committed pre-commit hooks (gitleaks secret scan + tripwire grep for record-like patterns
  and restricted-dataset markers), MIT license for code and CC BY 4.0 notice for content.
- Server-side security baseline on the GitHub repository (secret scanning, push protection,
  private vulnerability reporting, Dependabot alerts, CodeQL default setup, rulesets on
  `main`, hardened Actions permissions) with a living checklist in
  `docs/SECURITY-BASELINE.md` and committed ruleset exports.
- Community and governance pack: README, CONTRIBUTING with Developer Certificate of Origin
  and the three synthetic-provenance attestations, Contributor Covenant 3.0, SECURITY.md,
  SUPPORT.md, issue forms and pull-request template, CODEOWNERS, `CITATION.cff`, Dependabot
  configuration, third-party notices stub, and the data/asset registry.
- Name and identity screening record (`docs/NAME-SCREEN.md`).
- Threat model, dependency policy, incident and correction procedures, and the closed MIMIC
  gate document under `docs/`.
- Claim–evidence matrix (`docs/CLAIMS.md`) with the standing-disclaimer canonical block,
  release criteria (`docs/RELEASE-CRITERIA.md`), and this changelog.
- Clinical governance instruments under `docs/clinical/` (each versioned 1.0): citation
  policy with approved-source tiers and the Joint Commission NPSG.03.06.01 → NPG.14.05.01
  transition rule, clinical self-review checklist, stigma-safety checklist, and the public
  review-record template with pre-brief badge fields. Pointer rows for the verified sources
  added to the data/asset registry.
- Discrepancy taxonomy v1.0 (`docs/clinical/TAXONOMY.md`): the five metadata axes every
  authored discrepancy will carry (type, causal mechanism, detectability, urgency, harm class
  with severity read as potential worst-credible outcome), the phenotype predicates the
  coverage tool will evaluate, divergence notes against the cited sources, the enum export the
  content schema imports verbatim, and a cited register of its sources. Twenty pointer rows
  added to the citation policy and the data/asset registry.
- Toolchain bootstrap under `medrecsim/`: pnpm workspace with engine, schema, content-tools,
  and app packages; TypeScript (strict), Vite, Vitest with fast-check, ESLint with an
  engine-determinism rule, Prettier; six architecture decision records under `docs/adr/`
  (Svelte 5, Zod 4 with exported JSON Schema, build-time content compile, pnpm, no UI state
  library, fast-check) each carrying measured spike evidence; continuous integration on Ubuntu
  and Windows with bundle-budget, no-network (Content-Security-Policy), SPDX-header, claims,
  action-pin, Developer Certificate of Origin, and dependency-review checks; GitHub Pages
  deployment from `main` gated on that workflow; a hello-world page rendering the standing
  disclaimer banner; third-party notices generated from the lockfile.
- Content schema v0.1 (`@medrecsim/schema`): Zod 4 schemas for case bundles (metadata, the
  learner-observable evidence layer, the author-only reference layer, citation records, review
  records), the formulary package, and the fictional-universe registry, with the taxonomy enums
  imported verbatim; the two-layer contract enforced at the TypeScript project level with a
  compile-error fixture; a content CLI (`validate`, `fixtures`, `compile`, `schema-export`)
  running the core invariant subset (timestamps, formulary references, layer separation,
  five-axis discrepancy metadata, action sets with the harm-language lint, metadata and review
  linkage, schema-version stamps) plus citation-presence, SPDX-header, and registry-row checks;
  a negative-fixture suite rejected by invariant name in CI; a structure-complete exemplar
  scaffold with placeholder text; build-time YAML-to-JSON compilation; an authoring guide; a
  seventh architecture decision record for the schema tensions.
- Visual identity and originality pack: original design tokens (palette in light and dark
  themes with a contrast test as the contract, type scale, spacing, focus and motion tokens);
  two self-hosted SIL Open Font License typefaces (Atkinson Hyperlegible Next for documents,
  Caveat for authored handwriting) subset to Latin with provenance, registry and notice rows;
  the trade-dress originality checklist (`docs/ORIGINALITY-CHECKLIST.md`) with a recorded
  composition-level desk review and seven documented divergences; the fictional-universe
  registry seeded with screened names (one fictional city, a hospital, a community pharmacy, a
  primary-care practice, five recurring clinicians) and visibly fictional identifier rules
  enforced by the validator; banner and review-badge component specs with a pure badge-text
  helper; an asset-hygiene check (EXIF, XMP, IPTC and SVG editor metadata) in CI and the
  pre-commit hook; an eighth architecture decision record.
- Engine core (`@medrecsim/engine`): a pure, headless, event-sourced session — state is a
  fold over an append-only log of learner actions (opening sources, examining artifacts,
  asking authored questions, escalating and awaiting responses, the three workspace
  artifacts) with typed rejections; a simulated clock in minutes since admission that parses
  and formats instants without the platform clock and fires authored threshold events
  deterministically on crossing; escalation availability windows evaluated on the case-local
  clock (the compile step now records the case's UTC offset); an evidence projection that
  shows only what the learner has earned and cannot name a reference-layer type (an
  evidence-only TypeScript project with a compile-error fixture, proven in CI beside the
  schema's); post-admission decisions structurally separated from the reconstructed
  pre-admission history with a typed error and a property test; a persistence adapter that
  stores the action log in a versioned envelope and discards it politely on any version or
  content mismatch; the session seam with fail-closed signature and debrief stubs pending the
  scoring work; the engine determinism lint rule made real; a 1000-log replay-equivalence
  property test; a ninth architecture decision record.
- Engine signature gate and hint recording: a case can be signed only when every medication the
  learner has seen carries an admission status (unable to verify and defer with plan count), no
  discrepancy-log entry is left open, and every entry marked escalated names a channel the
  learner actually tried; each blocking reason is returned on its own, and a stored session
  signed too early is discarded. Hints are asked for one grade at a time (nudge, directed, then
  where to look), cost no simulated time, and are recorded for the debrief, never subtracted
  from a score. How the five subscores will count is recorded as decisions D-SCOR-004 and
  D-WF-005.
- Engine subscores, the first two of five, returned once a case is signed as per-item tallies
  (met, partially met or not met, each with its reasons) with no composite number. Information
  seeking counts the critical evidence reached, whether an evidence path sufficient for each
  discrepancy was completed, and whether urgent discrepancies' critical evidence came before
  low-yield sources; discrepancy detection labels each discrepancy critical, elevated or standard
  and counts each label separately. A discrepancy first logged after a hint that showed where to
  look counts as found with support; no other hint, extra evidence or unnecessary escalation
  lowers any item, which property tests check. The readings are recorded as decision D-SCOR-005.
- Engine subscores, the other three of five, in the same per-item form with no composite number.
  Action safety rates each admission action against the case's accepted, partially accepted and
  unsafe sets, an unlisted action taking the case's default rating; an unsafe action is never
  blocked during the case and is shown after signature with its authored mechanism of harm.
  Uncertainty and escalation handling counts the required escalations made (by the case's
  deadline, where it sets one), history lines that mark verified a medication whose use cannot be
  known, and logged discrepancies the case could resolve that were deferred instead, with a
  pointer to the evidence left unread. Documentation quality counts complete history lines and
  discrepancy-log entries, and chosen rationales that match the authored ones. A medication whose
  use cannot be known is judged only on its history line, as decision D-SCOR-006 records.
- Engine debrief data, returned beside the subscores once a case is signed, for the debrief
  screen to come: a timeline derived from the learner's recorded actions (sources opened,
  questions asked and through whom, artifacts examined, calls made, waited for and answered,
  sources becoming available, every change to the working history, discrepancy log and action
  list with the line before and after, hints shown, the signature) and, for each discrepancy,
  when it first became knowable, when the learner had the evidence for it and when they logged
  it, beside its authored teaching card, the action-set entries with their mechanisms of harm,
  and every citation they name. What "knowable" means is recorded as decision D-PED-003.
- A golden-case harness: authored action scripts replayed through the engine (three against the
  placeholder exemplar: full credit, hints used, an unsafe path), each run's artifacts,
  subscores, debrief data and action-log hash compared in CI with a committed snapshot. A
  snapshot is rewritten only with `pnpm run golden --update`, which the pull-request template
  flags as a scoring change for the owner's review.
- Formulary review table: `pnpm content:flags` writes `medrecsim/content/formulary/FLAGS.md`,
  every flag and monitoring note with its citations, and fails on a one-sided look-alike pair or
  a flag without a Tier-A source of its kind; CI's content stage runs it. The content CLI also
  validates the formulary package's review record.

### Changed

- Toolchain moved to the Node 26 LTS line (26.13.1, from 24.14.1) on 2026-11-27. Node 26 ships
  no Corepack, so pnpm 11.25.0 now comes from a repository script that installs pnpm's registry
  tarball only when it matches the SHA-512 pinned in `package.json`. The install guards that
  pnpm 11 had been ignoring in `.npmrc` (`engine-strict`, `ignore-scripts`, `save-exact`) now
  sit in `pnpm-workspace.yaml`, so an install on the wrong Node line fails.
- pnpm moved to 12.23.0 (from 11.25.0) on 2026-11-28. pnpm 12 is a native program delivered as
  a separate download for each operating system, so the repository script that installs pnpm
  now checks that download against the SHA-512 hash pnpm records in `pnpm-lock.yaml`, as well as
  pnpm's npm wrapper against the hash in `package.json`, and installs nothing unless both match;
  no install script from either download runs.

### Security

- Dependencies brought current (2026-11-26): Dependabot's grouped updates were reviewed under
  the dependency policy and merged. They bring Svelte 5.59 (the one runtime package), Vite 8.3,
  Vitest 5, jsdom 31, Zod 4.6 and eleven more development tools, plus `actions/setup-node` 7.1
  and `actions/dependency-review-action` 5.0.1. Two transitive packages (`devalue`,
  `source-map-js`) were re-resolved in the lockfile, so no open Dependabot alert matches a
  locked version.

### Content

- Formulary `medrecsim-formulary` 0.1.0 (content schema 0.1), wave 1a: 21 entries (the
  introductory case's medicines, common over-the-counter products, background medicines and the
  look-alike partners they need) with 11 Tier-A citation records; review record v1,
  physician-reviewed (single reviewer), 2026-11-28.

[Unreleased]: https://github.com/willtfarrington/medrecsim/commits/main
