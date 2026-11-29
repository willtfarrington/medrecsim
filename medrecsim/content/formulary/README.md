<!-- SPDX-License-Identifier: CC-BY-4.0 -->

# content/formulary

Versioned synthetic formulary package (D-DATA-001, D-DATA-004): real generic names, original
descriptions, fictional brand coinages only, no bundled external terminology; pill appearance
as text (D-UX-004). `formulary.yaml` is the package manifest (`formularyVersion`); each entry is
one file under `entries/` named by its id (`rx-<generic>.yaml`); `citations.yaml` holds the
records that entry flags and monitoring notes cite (CITATION-POLICY.md §4); `CHANGELOG.md`
records each version; `FLAGS.md` is the generated review table; `review-record.yaml`, once the
owner signs, is the package's public review record (REVIEW-RECORD-TEMPLATE.md §5). Content here
is licensed CC BY 4.0 (see `../../../LICENSE-CONTENT.md`).

## Waves

- **0.1.0, wave 1a (EP-13):** C01's medicines, the common over-the-counter set and the
  look-alike partners they need — 21 entries.
- **Wave 1b (EP-13a)** adds the high-alert set and **wave 1c (EP-13b)** the rest of the roster
  set, each with its own version and review record; **wave 2 (EP-33)** pads toward the 150–250
  band (OQ-5).

The two `placeholder: true` scaffold entries from EP-9 stay while the exemplar bundle, its
golden snapshots and the engine tests resolve them; they are never compiled without
`--include-drafts` and are left out of `FLAGS.md` and of every review.

## Authoring conventions (from EP-13)

- **Strengths** are checked read-only against RxNorm's clinical drug names (RxNav; registry row
  `RXNORM-RXNAV`) on the authoring date; nothing from RxNorm is copied in. Salt forms appear in
  the strength text where they matter (hyclate or monohydrate; hydrochloride or pamoate), and
  release forms the schema's `form` list does not name go in the strength text
  ("500 mg extended-release").
- **Look-alike partners** (`lasaPartners`) list the partners the current ISMP List of Confused
  Drug Names gives that are entries in this package version, on both sides. A partner that is
  not yet an entry is named in a comment at the top of the entry file (never a brand name), and
  the wave that adds it declares the pair on both sides.
- **Tall man letters** (`tallManName`) are set wherever the ISMP list prints them for the name,
  whether or not the partner is in the package yet.
- **Flags** cite at entry level (`citations`), one record per claim: the ISMP confused-names list
  for look-alike partners and tall man letters, the ISMP high-alert list for `highAlert`, the
  ISMP/CMS definition plus a drug-specific source for `timeCritical` (policy §3), and labeling
  for `narrowTherapeuticIndex`. Monitoring notes cite their own records, all Tier A.
  `pnpm content:flags` checks this and writes `FLAGS.md` (`--write`); CI fails a stale table.
- **Combination products** are entries of their own whose `combinationComponents` point at the
  single-ingredient entries.
- **Pill appearance** describes this formulary's fictional products: shape, colour, scoring or
  coating, and at most the strength as an imprint — never a real manufacturer's imprint code,
  and no claim that real products share a colour.
