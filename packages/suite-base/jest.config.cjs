// SPDX-FileCopyrightText: Copyright (C) 2023-2026 Bayerische Motoren Werke Aktiengesellschaft (BMW AG)<lichtblick@bmwgroup.com>
// SPDX-License-Identifier: MPL-2.0

// Jest runs every suite-base test that has not been migrated to Vitest yet. Paths listed in
// vitest-migrated-paths.json run under Vitest (see vitest.config.ts) and are ignored here.
const migratedPaths = require("./vitest-migrated-paths.json");

/** @type {import("jest").Config} */
module.exports = {
  // Native find is slow because it does not exclude files: https://github.com/facebook/jest/pull/11264#issuecomment-825377579
  testMatch: ["<rootDir>/src/**/*.test.ts(x)?"],
  testPathIgnorePatterns: migratedPaths.map((migratedPath) =>
    /\.test\.tsx?$/.test(migratedPath)
      ? `<rootDir>/${migratedPath}$`
      : `<rootDir>/${migratedPath}/`,
  ),
  transform: {
    "\\.m?jsx?$": ["babel-jest", { rootMode: "upward" }],
    "\\.tsx?$": "<rootDir>/src/test/transformers/typescriptTransformerWithRawImports.js",
    "\\.ne$": "<rootDir>/src/test/transformers/neTransformer.js",
    "\\.(bin|template|wasm)$": "<rootDir>/src/test/transformers/rawTransformer.js",
  },
  transformIgnorePatterns: [],
  globals: {
    ReactNull: null,
    LICHTBLICK_SUITE_VERSION: "TEST",
    API_URL: "/",
    DEV_WORKSPACE: "",
    OTLP_ENDPOINT: null,
  },
  setupFiles: ["<rootDir>/src/test/setup.ts", "jest-canvas-mock", "fake-indexeddb/auto"],
  setupFilesAfterEnv: ["<rootDir>/src/test/setupTestFramework.jest.ts"],
  restoreMocks: true,
  moduleNameMapper: {
    "\\.svg$": "<rootDir>/src/test/mocks/MockSvg.tsx",
    "\\.css$": "<rootDir>/src/test/mocks/MockCss.ts",
    "react-monaco-editor": "<rootDir>/src/test/stubs/MonacoEditor.tsx",
    "\\.(glb|md|png)$": "<rootDir>/src/test/mocks/fileMock.ts",
    "@lichtblick/suite-base/(.*)": "<rootDir>/src/$1",
  },
  haste: {
    forceNodeFilesystemAPI: true,
  },
};
