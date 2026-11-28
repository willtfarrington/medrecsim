# Security baseline — living checklist (D-SEC-001)

This document is the durable record of the medrecsim security baseline: the local half landed at
EP-0, the server-side (GitHub-hosted) half is configured at EP-1 per
[roadmap/EP-1-security-settings.md](../roadmap/EP-1-security-settings.md) and
[roadmap/appendices/governance-security.md](../roadmap/appendices/governance-security.md) §2.
Server-side settings live in the GitHub UI and can drift silently; every row below therefore
carries a **verified-on date** and the method used. This file records settings states and dates
only — never tokens, account details, or secret values.

**Re-verification triggers:** (1) every tagged release; (2) EP-38 release audit, gate 5
(security baseline re-verified); (3) any change to repository settings, rulesets, or Actions
policy — after which the live ruleset JSON must be re-exported into `docs/rulesets/` (see
"Drift rule" below).

**Related documents (EP-4):** [THREAT-MODEL.md](THREAT-MODEL.md) explains which asset and
trust boundary each row below protects; [DEPENDENCY-POLICY.md](DEPENDENCY-POLICY.md) governs
the supply-chain rows (A4, A5, A8–A10 and the EP-8 workflow items);
[INCIDENT-PROCEDURE.md](INCIDENT-PROCEDURE.md) is the response when a row fails and names the
ruleset ids in A6 for its temporary-bypass step; [MIMIC-GATE.md](MIMIC-GATE.md) relies on the
tripwire in row B4.

Status legend: ✅ verified · ⏳ pending owner action (this repo's agent sessions have no
repo-admin API access; see "How to complete" below) · ⛔ blocked (reason noted).

## A. Server-side items (EP-1 scope)

| # | Item | Prescribed state (D-SEC-001) | Status | Verified on | Method |
|---|------|------------------------------|--------|-------------|--------|
| A1 | Secret scanning | Enabled | ✅ | 2026-08-23 | `gh api` PATCH + read-back: `secret_scanning: enabled` |
| A2 | Push protection | Enabled | ✅ | 2026-08-23 | `gh api` PATCH + read-back: `secret_scanning_push_protection: enabled` |
| A3 | Private vulnerability reporting | Enabled | ✅ | 2026-08-23 | `gh api` PUT + read-back: `enabled: true` (was `false` pre-EP-1) |
| A4 | Dependabot alerts | Enabled (`dependabot.yml` config file itself is EP-2) | ✅ | 2026-08-23 | `gh api` PUT + read-back: `GET /vulnerability-alerts` → 204 |
| A5 | CodeQL default setup | Configured; first scan completes without configuration errors | ✅ configured / ⏳ first scan (EP-8, post-push — see row A5′ below) | 2026-08-23 | `gh api` PATCH + read-back: `state: configured`, `query_suite: default`. `languages: []` at EP-1 — no CodeQL-supported language existed; TypeScript landed at EP-8. |
| A5′ | CodeQL first scan | `languages` includes `javascript-typescript`; one completed analysis on `main` | ✅ | 2026-09-04 | Read-back after the EP-8 push: `languages: ["javascript","javascript-typescript","typescript"]`, `schedule: weekly`; "CodeQL Setup" run succeeded; `…/code-scanning/analyses` shows one CodeQL analysis on `refs/heads/main` (category `/language:javascript-typescript`, `error: ""`, `results_count: 0`) |
| A6 | Ruleset on `main` | Two active rulesets: [rulesets/main-history-protection.json](rulesets/main-history-protection.json) (block force-push + deletion, no bypass) and [rulesets/main-pr-gate.json](rulesets/main-pr-gate.json) (require PRs; repo-admin bypass) | ✅ | 2026-08-23 | `gh api` POST; read-back: ids 21252019 / 21252020, both `enforcement: active`. Committed JSON = live export (volatile fields stripped, see Drift rule). |
| A7 | Required status checks on `main` | `main-pr-gate` carries a `required_status_checks` rule naming the EP-8 CI checks: `build-test (ubuntu-latest)`, `build-test (windows-latest)`, `dco`, `dependency-review` (non-strict: a PR need not be up to date with `main`) | ✅ | 2026-09-04 | Owner decision (EP-8); `gh api` PUT on ruleset 21252020 + read-back: rules `pull_request`, `required_status_checks`; stripped live export re-committed as `docs/rulesets/main-pr-gate.json` (drift rule). Effect confirmed on the first Dependabot PR: all four checks reported. |
| A8 | Actions: default workflow permissions | Read-only | ✅ | 2026-08-23 | `gh api` PUT + read-back: `default_workflow_permissions: read` |
| A9 | Actions: "can create or approve pull requests" | OFF | ✅ | 2026-08-23 | `gh api` PUT + read-back: `can_approve_pull_request_reviews: false` |
| A10 | Fork PRs | Require approval for **all** outside collaborators. Standing policy: never combine `pull_request_target` with a checkout of fork code (enforced in workflow reviews from EP-8). | ✅ | 2026-08-23 | `gh api` PUT + read-back: `approval_policy: all_external_contributors` |
| A11 | Wiki | Disabled | ✅ | 2026-08-23 | `gh api` PATCH + read-back: `has_wiki: false` |
| A12 | Projects | Disabled | ✅ | 2026-08-23 | `gh api` PATCH + read-back: `has_projects: false` |
| A13 | Owner-account 2FA | Active | ⏳ owner-only (the CLI token has no account scope; `two_factor_authentication` unreadable) | — | UI: Settings → Password and authentication |
| A14 | No PATs or secrets anywhere in tree or history | Clean | ✅ | 2026-08-23 | `gitleaks dir .` (working tree) and `gitleaks git .` (all 4 commits): no leaks found |
| A15 | Push-protection live demo | Dummy-secret push blocked server-side on a scratch branch, branch deleted, no secret value retained | ⏳ owner-run (procedure below) | — | — |

## C. Workflow-level items (EP-8 scope — from [handoffs/EP-8.md](handoffs/EP-8.md))

The workflow files are `.github/workflows/ci.yml` and `.github/workflows/pages.yml`; the
toolchain checks live in `medrecsim/scripts/`. "File" in the Method column means the control is
verifiable by reading the committed file; "CI" means a job asserts it on every run.

| # | Item | Prescribed state (D-SEC-001, DEPENDENCY-POLICY §5/§7) | Status | Verified on | Method |
|---|------|--------------------------------------------------------|--------|-------------|--------|
| C1 | Every action reference SHA-pinned | Full-length commit SHA + tag comment on every `uses:` (8 references, all official `actions/*`) | ✅ | 2026-09-04 | CI: `check:action-pins` (fails on any tag/branch reference); file |
| C2 | Install scripts disabled | `medrecsim/pnpm-workspace.yaml`: `ignoreScripts: true`, `allowBuilds: {}`, `minimumReleaseAge: 1440` (the same file enforces the Node pin, `engineStrict: true`, DEPENDENCY-POLICY §5.7); `medrecsim/.npmrc` `ignore-scripts=true` serves npm only, since pnpm (11 and 12) reads no such setting from `.npmrc`; pnpm's own install scripts never run either (the provisioning installs it with scripts ignored, DEPENDENCY-POLICY §8) | ✅ | 2026-11-28 | File; `pnpm config get` under pnpm 12.23.0 reads each setting from `pnpm-workspace.yaml` and none from `.npmrc` (EP-11c); install log shows no scripts run. **EP-11b correction:** until then the row's first control was the `.npmrc` line, inert under pnpm 11 since EP-8; pnpm's own default and `allowBuilds: {}` had blocked scripts throughout |
| C3 | Frozen lockfile in CI | `pnpm install --frozen-lockfile` is the only dependency install command, and it fails unless the lockfile's `packageManagerDependencies` records the pinned pnpm (EP-11c); before it, `node scripts/provision-pnpm.mjs --beside-node` installs pnpm 12 from two registry tarballs, the wrapper and the runner's binary package, refused unless each matches its SHA-512 pin (`packageManager` and that lockfile record) and the two pins agree (EP-11b replaced `corepack enable`; EP-11c added the binary) | ✅ | 2026-11-28 | File; CI log: the provisioning step prints "each SHA-512 matches its pin" before the install (EP-11c's scratch-branch run, recorded in its handoff) |
| C4 | Least-privilege workflow tokens | Both workflows declare `permissions: contents: read`; `pages: write` + `id-token: write` only on the `deploy` job | ✅ | 2026-09-04 | File (and A8 repository default) |
| C5 | Forked-PR safety | `pull_request` only, never `pull_request_target`; no `secrets.*` references anywhere | ✅ | 2026-09-04 | File; `grep -r "pull_request_target\|secrets\." .github/workflows` → nothing |
| C6 | DCO check | `dco` job on every pull request (and on demand via `workflow_dispatch` against a branch); `scripts/check-dco.mjs`, no third-party app | ✅ | 2026-09-04 | File; live demo: `workflow_dispatch` of `ci.yml` on `scratch/dco-demo` (one unsigned commit) → `dco` job **failure** with the offending commit named, run 33916772806; branch deleted afterwards. On the first Dependabot PR (signed-off commits) the job passed. |
| C7 | Dependency review on PRs | `actions/dependency-review-action` with `fail-on-severity: low` and the §6.2 licence allow-list (+ MPL-2.0 for Vite's build-time `lightningcss`) | ✅ | 2026-09-04 | File |
| C8 | Pages deploys from `main` only, gated on CI | `pages.yml` triggers on `push: branches: [main]`; its `deploy` job `needs` the called CI workflow | ✅ | 2026-09-04 | File; first deploy: Pages run 33916677177 on `main` — `ci / build-test (ubuntu-latest)` success, `ci / build-test (windows-latest)` success, `deploy` success; https://willtfarrington.github.io/medrecsim/ returns HTTP 200 with the CSP meta and the banner text in the served bundle |
| C9 | `github-pages` environment restricted to `main` | Deployment-branch policy = `main` only | ✅ | 2026-09-04 | Owner decision (EP-8); read-back `environments/github-pages`: `custom_branch_policies: true`, `protected_branches: false`; `deployment-branch-policies`: exactly one entry `{name: "main", type: "branch"}` |
| C10 | Pages enabled with the Actions build type | `build_type: workflow`; no branch-source build (nothing outside `pages.yml` can publish) | ✅ | 2026-09-04 | Owner decision (EP-8); `gh api -X POST repos/$R/pages -f build_type=workflow`; read-back `build_type: "workflow"`, `public: true`, `https_enforced: true` |
| C11 | No-network runtime boundary (THREAT-MODEL B7) | CSP `<meta>` in the built `index.html`; `check:no-network` fails CI on network APIs / off-origin URLs; module-preload polyfill off | ✅ (static; runtime verification EP-15/EP-19) | 2026-09-04 | CI |
| C12 | Repository setting "require actions to be pinned to a full-length commit SHA" | ON (server-side backstop for C1) | ✅ | 2026-09-04 | Owner decision (EP-8); `gh api -X PUT repos/$R/actions/permissions … -F sha_pinning_required=true`; read-back `{"enabled":true,"allowed_actions":"all","sha_pinning_required":true}` |
| C13 | Bundle budget | `check:budget` fails CI above 300 KB gz initial JS (D-ARCH-007) | ✅ | 2026-09-04 | CI on every build (main: 10,780 B = 3.5 %); live demo: `scratch/bundle-budget-demo` with an incompressible ~478 KB constant → `Bundle budget` step **failure** on both lanes ("371,804 B gzipped = 121.0 % of the 307,200 B budget → FAIL"), run 33917083279; branch deleted afterwards |

## B. Local items (EP-0 scope — from [handoffs/EP-0.md](handoffs/EP-0.md))

| # | Item | Status | Verified on | Method |
|---|------|--------|-------------|--------|
| B1 | Layered `.gitignore`, `.local/` as line 1 (D-ROAD-002) | ✅ | 2026-08-23 | `git check-ignore -v` + `git ls-files` audit |
| B2 | `.gitattributes` LF policy + binary list | ✅ | 2026-08-23 | committed at `e537b11` |
| B3 | Pre-commit hook: gitleaks staged scan, **fails closed** if binary missing | ✅ | 2026-08-23 | blocked-secret demo (EP-0 handoff) |
| B4 | Pre-commit layer 2: tripwire grep (`.local/` paths, MRN/SSN/DOB patterns, mimic/physionet markers, `# SYNTHETIC` header enforcement) | ✅ | 2026-08-23 | tripwire demo (EP-0 handoff) |
| B5 | `.gitleaks.toml` pin (gitleaks v8.30.1) + synthetic-fixtures allowlist convention | ✅ | 2026-08-23 | committed at `e537b11` |
| B6 | Hook activation is per-clone (`git config core.hooksPath githooks`) — server-side push protection (A2) is the backstop for clones that skip it | ✅ documented | 2026-08-23 | `githooks/README.md` |

## How to complete the pending rows

Repo-admin access is required. `gh` was authenticated on the owner's machine on 2026-08-23
(keyring) and the command block below was executed then; it is kept for the remaining rows
(A13, A15), for re-verification at each trigger, and for reconfiguring after any drift. The
UI paths are the clickable equivalent. After either path, update the Status/Verified-on
columns above.

### Terminal path (GitHub CLI, after `gh auth login`)

```sh
R=willtfarrington/medrecsim

# A1+A2 — secret scanning + push protection
gh api -X PATCH "repos/$R" \
  -f 'security_and_analysis[secret_scanning][status]=enabled' \
  -f 'security_and_analysis[secret_scanning_push_protection][status]=enabled'

# A3 — private vulnerability reporting
gh api -X PUT "repos/$R/private-vulnerability-reporting"

# A4 — Dependabot alerts
gh api -X PUT "repos/$R/vulnerability-alerts"

# A5 — CodeQL default setup (may refuse until EP-8 adds a supported language — record & retry)
gh api -X PATCH "repos/$R/code-scanning/default-setup" -f state=configured

# A6 — rulesets (import the intended definitions committed in docs/rulesets/)
gh api -X POST "repos/$R/rulesets" --input docs/rulesets/main-history-protection.json
gh api -X POST "repos/$R/rulesets" --input docs/rulesets/main-pr-gate.json

# A8+A9 — Actions workflow permissions
gh api -X PUT "repos/$R/actions/permissions/workflow" \
  -f default_workflow_permissions=read -F can_approve_pull_request_reviews=false

# A10 — fork-PR approval policy (if this endpoint 404s on your gh version, use the UI path)
gh api -X PUT "repos/$R/actions/permissions/fork-pr-contributor-approval" \
  -f approval_policy=all_external_contributors

# A11+A12 — disable Wiki and Projects
gh api -X PATCH "repos/$R" -F has_wiki=false -F has_projects=false

# Verification (read back every setting; paste states/dates — never tokens — into this doc)
gh api "repos/$R" --jq '{has_wiki, has_projects, security_and_analysis}'
gh api "repos/$R/private-vulnerability-reporting"
gh api "repos/$R/vulnerability-alerts" -i --silent   # 204 = enabled
gh api "repos/$R/code-scanning/default-setup"
gh api "repos/$R/rulesets" --jq '.[] | {id, name, enforcement}'
gh api "repos/$R/actions/permissions/workflow"
```

### UI path

- **A1–A5:** Settings → Advanced Security (a.k.a. Code security and analysis): enable Secret
  scanning, Push protection, Private vulnerability reporting, Dependabot alerts; Code scanning →
  Set up → Default (CodeQL).
- **A6:** Settings → Rules → Rulesets → New branch ruleset → Import a ruleset → select the two
  files in `docs/rulesets/`.
- **A8–A10:** Settings → Actions → General: Workflow permissions = "Read repository contents and
  packages permissions"; uncheck "Allow GitHub Actions to create and approve pull requests";
  Fork pull request workflows from outside collaborators = "Require approval for all outside
  collaborators".
- **A11–A12:** Settings → General → Features: uncheck Wikis and Projects.
- **A13:** account Settings → Password and authentication: confirm 2FA is enabled.

### A15 — push-protection demo procedure (owner-run)

1. `git checkout -b scratch/push-protection-demo`
2. Add a file containing a **detectable but worthless** secret. A random made-up token usually
   fails the provider checksum and will NOT trigger detection (lesson from the EP-0 demo);
   the dependable test is a real credential that has already been revoked — e.g. create a
   fine-grained PAT with no scopes, revoke it immediately, then paste the revoked value.
   Never use a live credential.
3. `git commit --no-verify -m "push-protection demo"` — `--no-verify` deliberately bypasses the
   EP-0 local hook (which would otherwise block first); the demo targets the server backstop.
4. `git push origin scratch/push-protection-demo` — expect rejection with a `GH013` /
   "push protection" message.
5. `git checkout main && git branch -D scratch/push-protection-demo`; record the result here
   **describing, never quoting, the secret**. If the push was not blocked, delete the remote
   branch immediately (`git push origin --delete scratch/push-protection-demo`) and record the
   failure and its cause.

## Drift rule

The committed JSON in `docs/rulesets/` must always match the live rulesets. After any ruleset
change, re-export and diff:

```sh
gh api "repos/willtfarrington/medrecsim/rulesets" --jq '.[].id'   # list ids
gh api "repos/willtfarrington/medrecsim/rulesets/<id>"            # export; reconcile into docs/rulesets/
```

The committed files are the live export with the volatile server fields stripped
(`_links`, `node_id`, `created_at`, `updated_at`, `current_user_can_bypass`), pretty-printed;
strip the same fields when re-exporting so diffs stay meaningful. Stable fields (`id`,
`source`, `source_type`) are kept.

## Design notes (reversible technical decisions, logged per D-EXEC-003)

- **Two rulesets instead of one.** D-SEC-001's "no force-push, require PR + checks" is split so
  that history protection (force-push/deletion blocks) has **no bypass actors at all**, while
  the PR-gate ruleset grants the Repository admin role an always-bypass. Rationale: D-EXEC-002
  sessions work trunk-based on `main` during solo construction; a bypass on the PR gate keeps
  that workflow possible without ever weakening history protection. Revisit when outside
  contributions open up (EP-2/D-OSS-002) or at EP-8 when required checks are added.
- **Required status checks deferred to EP-8** (A7): a `required_status_checks` rule naming
  checks that do not exist yet would block every PR; the brief prescribes adding the names once
  CI exists.
