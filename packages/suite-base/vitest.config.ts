// SPDX-FileCopyrightText: Copyright (C) 2023-2026 Bayerische Motoren Werke Aktiengesellschaft (BMW AG)<lichtblick@bmwgroup.com>
// SPDX-License-Identifier: MPL-2.0

import path from "node:path";
import { defineProject, mergeConfig } from "vitest/config";

import { assetMocksPlugin, nearleyPlugin, rawFilePlugin } from "../../vitest.plugins";
import { sharedProjectConfig } from "../../vitest.shared";

const src = path.join(__dirname, "src");

export default mergeConfig(
  sharedProjectConfig,
  defineProject({
    plugins: [
      nearleyPlugin(),
      rawFilePlugin(),
      assetMocksPlugin({
        svg: path.join(src, "test/mocks/MockSvg.tsx"),
        css: path.join(src, "test/mocks/MockCss.ts"),
        file: path.join(src, "test/mocks/fileMock.ts"),
        monacoEditor: path.join(src, "test/stubs/MonacoEditor.tsx"),
      }),
    ],
    resolve: {
      alias: [
        { find: /^@lichtblick\/suite-base\/(.*)$/, replacement: `${src}/$1` },
        // Use the ESM build like webpack does; Node resolution picks the UMD build (`main`), which
        // lacks the named `Zoom` export.
        {
          find: /^@lichtblick\/chartjs-plugin-zoom$/,
          replacement: "@lichtblick/chartjs-plugin-zoom/dist/chartjs-plugin-zoom.esm.js",
        },
      ],
    },
    test: {
      name: "suite-base",
      include: ["src/**/*.test.ts?(x)"],
      setupFiles: [
        "src/test/setup.ts",
        "src/test/setupCanvasMock.ts",
        "fake-indexeddb/auto",
        "src/test/setupTestFramework.ts",
      ],
      restoreMocks: true,
      server: {
        deps: {
          // Process the aliased ESM build of the zoom plugin through Vite.
          inline: ["@lichtblick/chartjs-plugin-zoom"],
        },
      },
    },
  }),
);
