// SPDX-FileCopyrightText: Copyright (C) 2023-2026 Bayerische Motoren Werke Aktiengesellschaft (BMW AG)<lichtblick@bmwgroup.com>
// SPDX-License-Identifier: MPL-2.0

import path from "node:path";
import { defineProject, mergeConfig } from "vitest/config";

import { sharedProjectConfig } from "../../vitest.shared";

const suiteBaseSrc = path.join(__dirname, "../suite-base/src");

export default mergeConfig(
  sharedProjectConfig,
  defineProject({
    resolve: {
      alias: [{ find: /^@lichtblick\/suite-base\/(.*)$/, replacement: `${suiteBaseSrc}/$1` }],
    },
    test: {
      name: "suite-web",
      include: ["src/**/*.test.ts?(x)"],
      setupFiles: [path.join(suiteBaseSrc, "test/setup.ts")],
      restoreMocks: true,
    },
  }),
);
