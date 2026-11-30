// SPDX-FileCopyrightText: Copyright (C) 2023-2026 Bayerische Motoren Werke Aktiengesellschaft (BMW AG)<lichtblick@bmwgroup.com>
// SPDX-License-Identifier: MPL-2.0

import { defineConfig } from "vitest/config";

// Packages are migrated from Jest to Vitest incrementally. A package listed here must not also
// have a jest.config.json, otherwise its tests would run under both runners.
export default defineConfig({
  test: {
    // Run hooks in declaration order like Jest. With the default "stack" order, @testing-library's
    // auto-cleanup (registered on import) would unmount before the setup files' console guards run.
    sequence: { hooks: "list" },
    projects: [
      "benchmark",
      "benchmark/e2e",
      "packages/den",
      "packages/eslint-plugin-suite",
      "packages/hooks",
      "packages/mcap-support",
      "packages/message-path",
      "packages/suite-base",
      "packages/suite-desktop",
      "packages/suite-web",
    ],
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov"],
      // Kept separate from Jest's "coverage/" output while both runners coexist.
      reportsDirectory: "coverage/vitest",
    },
  },
});
