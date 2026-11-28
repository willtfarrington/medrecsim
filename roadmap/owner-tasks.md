# Owner tasks — what only the owner can do

One line per task (clauderoadmapwrangler D-10): `- [ ] OT-n (EP-k, date) text`, ending
`[before EP-m]` only when EP-m builds on it. Sessions append at completion; the owner ticks a task
in Roadmap Wrangler or here.

- [ ] OT-1 (EP-12d, 2026-11-27) Decide this PC's global pnpm. `%APPDATA%\npm` holds pnpm 12.23.0
  since 2026-11-27 14:27 (what installed it is unchecked), so `pnpm` typed in `medrecsim\medrecsim`
  stops with `ERR_PNPM_BAD_PM_VERSION`: the project pins 11.25.0 with `pmOnFail: error`. Either
  restore the pin for every project on the PC by running `node scripts/provision-pnpm.mjs` in
  `medrecsim\medrecsim` (it installs 11.25.0 there only if the SHA-512 matches), or keep pnpm 12
  and ask a session to propose a row moving medrecsim to it. Until then a session installs 11.25.0
  into its scratch folder (`--prefix <folder>`) and puts that folder first on PATH, as EP-12d did.
