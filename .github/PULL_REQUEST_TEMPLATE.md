<!-- Thank you. Please read CONTRIBUTING.md first. Pull requests that add new clinical cases,
     formulary entries, or teaching notes, or that change accepted/unsafe action sets or scoring,
     are not accepted; open an issue instead. -->

## What this changes

<!-- One paragraph. Link the issue this was agreed in. -->

Closes #

## Kind of change

- [ ] Bug fix
- [ ] Typo or wording fix (non-clinical)
- [ ] Accessibility fix (say which assistive technology and browser you tested with below)
- [ ] Tooling or CI (no new runtime dependencies)

## Developer Certificate of Origin

- [ ] Every commit in this pull request carries a `Signed-off-by:` line with my real name and
      an email address I control, certifying the DCO 1.1 as reproduced in CONTRIBUTING.md.

## Attestations (all three required)

- [ ] **No PHI, no real-patient-derived content, no restricted data.** This contribution
      contains no protected health information, no content derived from any real patient
      (including cases "de-identified from memory"), no employer or institutional data or
      screenshots, and no material from restricted datasets, including MIMIC or any other
      credentialed dataset.
- [ ] **Synthetic provenance and AI-assistance disclosure.** All content in this contribution
      is fictional and synthetic. If an AI tool assisted in producing any part of it, I have said
      so in this description.
- [ ] **Rights to contribute.** I have the right to submit this work under the project's
      licenses (MIT for code, CC BY 4.0 for content); it is not encumbered by third-party rights,
      contains no proprietary material, and reproduces no third-party trade dress, branding, or
      interface design.

## Claims and evidence

- [ ] This pull request adds **no new outward claim** about what the project is, does, or has
      been shown to do. If it does, it adds a matching row to `docs/CLAIMS.md` with the evidence
      or softening for that claim.
- [ ] Wording follows the copy rule: "physician-reviewed (single reviewer)" and
      never "expert-reviewed".

## Golden snapshots (owner review required if checked)

- [ ] This pull request **updates golden-case snapshots** (the
      `*.snapshot.json` files under `medrecsim/tests/golden/`,
      rewritten with `pnpm run golden --update`). I have explained
      below which scoring or debrief behavior changes and why it is
      intended. A snapshot update is a scoring-semantics change and
      is merged only after the owner's review.

## Verification

- [ ] Continuous integration is green on this pull request.
- [ ] I ran the pre-commit hooks locally (`git config core.hooksPath githooks`).

<!-- Testing notes, assistive-technology details, AI-assistance disclosure, and anything else
     the reviewer should know: -->
