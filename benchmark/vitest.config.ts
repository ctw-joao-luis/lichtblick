// SPDX-FileCopyrightText: Copyright (C) 2023-2026 Bayerische Motoren Werke Aktiengesellschaft (BMW AG)<lichtblick@bmwgroup.com>
// SPDX-License-Identifier: MPL-2.0

import path from "node:path";
import { defineProject, mergeConfig } from "vitest/config";

import { sharedProjectConfig } from "../vitest.shared";

const suiteBaseSrc = path.join(__dirname, "../packages/suite-base/src");

export default mergeConfig(
  sharedProjectConfig,
  defineProject({
    resolve: {
      alias: [{ find: /^@lichtblick\/suite-base\/(.*)$/, replacement: `${suiteBaseSrc}/$1` }],
    },
    test: {
      name: "benchmark",
      include: ["**/*.test.ts?(x)"],
      // benchmark/e2e is its own project (benchmark/e2e/vitest.config.ts).
      exclude: ["e2e/**", "**/node_modules/**", "**/dist/**"],
      setupFiles: [path.join(suiteBaseSrc, "test/setup.ts")],
      restoreMocks: true,
    },
  }),
);
