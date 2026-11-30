// SPDX-FileCopyrightText: Copyright (C) 2023-2026 Bayerische Motoren Werke Aktiengesellschaft (BMW AG)<lichtblick@bmwgroup.com>
// SPDX-License-Identifier: MPL-2.0

import { defineProject, mergeConfig } from "vitest/config";

import { nearleyPlugin } from "../../vitest.plugins";
import { sharedProjectConfig } from "../../vitest.shared";

export default mergeConfig(
  sharedProjectConfig,
  defineProject({
    plugins: [nearleyPlugin()],
    test: {
      name: "message-path",
      include: ["src/**/*.test.ts?(x)"],
    },
  }),
);
