// SPDX-License-Identifier: MIT
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// The golden harness (EP-12c; D-QA-001, OQ-8): its own run (`pnpm run golden`, CI stage 6),
// never part of `pnpm run test`. `pnpm run golden --update` rewrites the snapshots. The root is
// the workspace, so Vite's cache stays in its node_modules, out of the golden folders.
export default defineConfig({
  test: {
    name: 'golden',
    root: fileURLToPath(new URL('../..', import.meta.url)),
    environment: 'node',
    include: ['tests/golden/**/*.test.ts'],
  },
});
