// SPDX-FileCopyrightText: Copyright (C) 2023-2026 Bayerische Motoren Werke Aktiengesellschaft (BMW AG)<lichtblick@bmwgroup.com>
// SPDX-License-Identifier: MPL-2.0

// Vite plugins used by the Vitest projects to mirror the webpack loaders the app is built with.

import fs from "node:fs";
import { createRequire } from "node:module";
import type { Plugin } from "vite";

const require = createRequire(__filename);

function stripQuery(id: string): string {
  return id.split("?")[0]!;
}

/** Compiles nearley (`.ne`) grammar files to JavaScript on import. */
export function nearleyPlugin(): Plugin {
  return {
    name: "lichtblick:nearley",
    enforce: "pre",
    transform(source, id) {
      if (!stripQuery(id).endsWith(".ne")) {
        return undefined;
      }
      // From https://nearley.js.org/docs/using-in-frontend
      const nearley = require("nearley");
      const compile = require("nearley/lib/compile");
      const generate = require("nearley/lib/generate");
      const nearleyGrammar = require("nearley/lib/nearley-language-bootstrapped");

      const grammarParser = new nearley.Parser(nearleyGrammar);
      grammarParser.feed(source);
      const grammarAst = grammarParser.results[0];
      const grammarInfoObject = compile(grammarAst, {});
      const code: string = generate(grammarInfoObject, "grammar");
      return { code, map: null };
    },
  };
}

/** Imports `.bin`, `.template` and `.wasm` files as strings, like webpack's raw loader. */
export function rawFilePlugin(): Plugin {
  const extensions = /\.(bin|template|wasm)$/;
  return {
    name: "lichtblick:raw-file",
    enforce: "pre",
    load(id) {
      const file = stripQuery(id);
      if (!extensions.test(file) || id.includes("?")) {
        return undefined;
      }
      return `export default ${JSON.stringify(fs.readFileSync(file, "utf-8"))};`;
    },
  };
}

/** Redirects asset and heavy-dependency imports to lightweight test mocks. */
export function assetMocksPlugin(mocks: {
  svg: string;
  css: string;
  file: string;
  monacoEditor: string;
}): Plugin {
  return {
    name: "lichtblick:asset-mocks",
    enforce: "pre",
    resolveId(source) {
      const clean = stripQuery(source);
      if (source.includes("?raw")) {
        return undefined;
      }
      if (source === "react-monaco-editor") {
        return mocks.monacoEditor;
      }
      if (clean.endsWith(".svg")) {
        return mocks.svg;
      }
      if (clean.endsWith(".css")) {
        return mocks.css;
      }
      if (/\.(glb|md|png)$/.test(clean)) {
        return mocks.file;
      }
      return undefined;
    },
  };
}
