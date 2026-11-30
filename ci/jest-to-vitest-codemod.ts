// SPDX-FileCopyrightText: Copyright (C) 2023-2026 Bayerische Motoren Werke Aktiengesellschaft (BMW AG)<lichtblick@bmwgroup.com>
// SPDX-License-Identifier: MPL-2.0

// Mechanical Jest -> Vitest rewrite used during the test-runner migration.
//
// Usage: yarn ts-node ci/jest-to-vitest-codemod.ts <file-or-dir>...
//
// Handles: `@jest-environment` docblocks, `jest.*` -> `vi.*`, Jest mock types -> Vitest types
// (with an `import type ... from "vitest"`), `jest.requireActual` inside `jest.mock` factories ->
// `await vi.importActual` (factory made async), and `jest.setTimeout`.
// Anything it cannot rewrite safely (`requireActual` outside a mock factory, `requireMock`,
// `isolateModules`) is reported for manual follow-up.

import fs from "node:fs";
import path from "node:path";

const TYPE_MAP: Record<string, string> = {
  MockedFunction: "MockedFunction",
  MockedClass: "MockedClass",
  MockableFunction: "Mock",
  SpyInstance: "MockInstance",
  Mocked: "Mocked",
  Mock: "Mock",
};

/** Index of the parenthesis closing the one at `open`, skipping strings, templates and comments. */
function findClosingParen(src: string, open: number): number {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    const ch = src[i]!;
    if (ch === '"' || ch === "'" || ch === "`") {
      i = skipString(src, i);
      continue;
    }
    if (ch === "/" && src[i + 1] === "/") {
      i = src.indexOf("\n", i);
      if (i === -1) {
        return -1;
      }
      continue;
    }
    if (ch === "/" && src[i + 1] === "*") {
      i = src.indexOf("*/", i) + 1;
      continue;
    }
    if (ch === "(") {
      depth++;
    } else if (ch === ")") {
      depth--;
      if (depth === 0) {
        return i;
      }
    }
  }
  return -1;
}

function skipString(src: string, start: number): number {
  const quote = src[start];
  for (let i = start + 1; i < src.length; i++) {
    const ch = src[i];
    if (ch === "\\") {
      i++;
    } else if (quote === "`" && ch === "$" && src[i + 1] === "{") {
      let depth = 1;
      i += 2;
      for (; i < src.length && depth > 0; i++) {
        if (src[i] === "{") {
          depth++;
        } else if (src[i] === "}") {
          depth--;
        } else if (src[i] === '"' || src[i] === "'" || src[i] === "`") {
          i = skipString(src, i);
        }
      }
      i--;
    } else if (ch === quote) {
      return i;
    }
  }
  return src.length;
}

function findClosingBrace(src: string, open: number): number {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    const ch = src[i]!;
    if (ch === '"' || ch === "'" || ch === "`") {
      i = skipString(src, i);
    } else if (ch === "/" && src[i + 1] === "/") {
      i = src.indexOf("\n", i);
    } else if (ch === "/" && src[i + 1] === "*") {
      i = src.indexOf("*/", i) + 1;
    } else if (ch === "{") {
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0) {
        return i;
      }
    }
  }
  return -1;
}

/**
 * Vitest 4 calls mock implementations with `new` as-is, so arrow functions (not constructible)
 * break mocked classes. Rewrites arrow implementations passed to `vi.fn(...)` /
 * `.mockImplementation(...)` / `.mockImplementationOnce(...)` into `function` expressions.
 * Opt-in (`--constructable`) because it is only needed where the mock is constructed with `new`.
 */
export function arrowImplsToFunctions(src: string): string {
  const re = /(\bvi\.fn|\.mockImplementation(?:Once)?)\(\s*(async\s+)?\(/g;
  let out = "";
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(src)) != undefined) {
    const callOpen = match.index + match[1]!.length;
    const callClose = findClosingParen(src, callOpen);
    const paramsOpen = match.index + match[0].length - 1;
    const paramsClose = findClosingParen(src, paramsOpen);
    const arrow = /^\s*(?::\s*[^=]+?)?\s*=>\s*/.exec(src.slice(paramsClose + 1));
    if (callClose === -1 || paramsClose === -1 || !arrow) {
      continue;
    }
    const bodyStart = paramsClose + 1 + arrow[0].length;
    let body: string;
    let end: number;
    if (src[bodyStart] === "{") {
      end = findClosingBrace(src, bodyStart);
      body = src.slice(bodyStart, end + 1);
    } else {
      // Expression body runs to the end of the enclosing call's first argument.
      let exprEnd = callClose;
      let depth = 0;
      for (let i = bodyStart; i < callClose; i++) {
        const ch = src[i]!;
        if (ch === '"' || ch === "'" || ch === "`") {
          i = skipString(src, i);
        } else if ("([{".includes(ch)) {
          depth++;
        } else if (")]}".includes(ch)) {
          depth--;
        } else if (ch === "," && depth === 0) {
          exprEnd = i;
          break;
        }
      }
      end = exprEnd - 1;
      let expr = src.slice(bodyStart, exprEnd).trim();
      if (expr.startsWith("(") && findClosingParen(expr, 0) === expr.length - 1) {
        expr = expr.slice(1, -1).trim();
      }
      // Parenthesized so a multi-line expression is not cut off by automatic semicolon insertion.
      body = `{ return (${expr}); }`;
    }
    if (/\bthis\b/.test(body)) {
      continue;
    }
    const params = src.slice(paramsOpen, paramsClose + 1);
    const returnType = arrow[0].replace(/=>\s*$/, "").trimEnd();
    out +=
      src.slice(last, callOpen + 1) + `${match[2] ?? ""}function ${params}${returnType} ${body}`;
    last = end + 1;
    re.lastIndex = end + 1;
  }
  return out + src.slice(last);
}

function isObjectLiteral(expr: string): boolean {
  return expr.startsWith("{") && findClosingBrace(expr, 0) === expr.length - 1;
}

/** Top-level keys of an object literal (spreads are reported as "..."). */
function topLevelKeys(obj: string): string[] {
  const keys: string[] = [];
  let depth = 0;
  let segmentStart = 1;
  const flush = (end: number) => {
    const segment = obj.slice(segmentStart, end).trim();
    if (segment.startsWith("...")) {
      keys.push("...");
    } else if (segment) {
      keys.push(/^["']?([\w$]+)/.exec(segment)?.[1] ?? "");
    }
  };
  for (let i = 1; i < obj.length - 1; i++) {
    const ch = obj[i]!;
    if (ch === '"' || ch === "'" || ch === "`") {
      i = skipString(obj, i);
    } else if (ch === "/" && obj[i + 1] === "/") {
      i = obj.indexOf("\n", i);
    } else if ("([{".includes(ch)) {
      depth++;
    } else if (")]}".includes(ch)) {
      depth--;
    } else if (ch === "," && depth === 0) {
      flush(i);
      segmentStart = i + 1;
    }
  }
  flush(obj.length - 1);
  return keys;
}

// Modules whose consumers only use the default export, so a factory returning just named members
// relied on Babel's CommonJS interop (`default` = the whole object).
const DEFAULT_ONLY_MODULES = new Set(["@lichtblick/log"]);

/**
 * Babel's CommonJS interop let Jest mock factories return a bare function/class (used as the
 * default export) or, for default-imported modules, an object without `default`. Vitest needs an
 * explicit `default` key. Rewrites the unambiguous cases and reports the rest.
 */
export function addDefaultToMockFactories(src: string, warnings: string[]): string {
  const re = /\bvi\.mock\(\s*(["'])([^"']+)\1\s*,\s*(async\s+)?\(\s*\)\s*=>\s*/g;
  let out = "";
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(src)) != undefined) {
    const specifier = match[2]!;
    const bodyStart = match.index + match[0].length;
    const callClose = findClosingParen(src, src.indexOf("(", match.index));
    let exprStart: number;
    let exprEnd: number; // exclusive
    if (src[bodyStart] === "{") {
      const bodyEnd = findClosingBrace(src, bodyStart);
      const body = src.slice(bodyStart + 1, bodyEnd);
      const ret = /^\s*return\s+/.exec(body);
      // Only rewrite blocks consisting of a single return statement.
      if (!ret) {
        continue;
      }
      exprStart = bodyStart + 1 + ret[0].length;
      exprEnd = src.lastIndexOf(";", bodyEnd);
      if (exprEnd < exprStart || src.slice(exprEnd + 1, bodyEnd).trim() !== "") {
        continue;
      }
    } else {
      exprStart = bodyStart;
      exprEnd = callClose;
      const tail = src.slice(exprStart, exprEnd);
      const trailingComma = /,\s*$/.exec(tail);
      if (trailingComma) {
        exprEnd -= trailingComma[0].length;
      }
    }
    let expr = src.slice(exprStart, exprEnd).trim();
    while (expr.startsWith("(") && findClosingParen(expr, 0) === expr.length - 1) {
      expr = expr.slice(1, -1).trim();
    }
    let replacement: string | undefined;
    if (isObjectLiteral(expr)) {
      const keys = topLevelKeys(expr);
      if (
        DEFAULT_ONLY_MODULES.has(specifier) &&
        !keys.includes("default") &&
        !keys.includes("...")
      ) {
        replacement = `{ default: ${expr} }`;
      }
    } else if (
      /^(vi\.fn\b|class\b|function\b|Object\.assign\(\s*vi\.fn\b|["'`]|\d)/.test(expr) ||
      /^(async\s+)?(\([^)]*\)|[\w$]+)\s*(:\s*[^=]+)?=>/.test(expr)
    ) {
      replacement = `{ default: ${expr} }`;
    } else {
      warnings.push(
        `vi.mock("${specifier}") factory returns a non-object; check its default export`,
      );
    }
    if (replacement != undefined) {
      const body = src[bodyStart] === "{" ? replacement : `(${replacement})`;
      out += src.slice(last, exprStart) + body;
      last = exprEnd;
      re.lastIndex = exprEnd;
    }
  }
  return out + src.slice(last);
}

/** Rewrite `jest.mock(...)` factories that call `jest.requireActual` into async factories. */
function rewriteMockFactories(src: string): string {
  const re = /\bjest\s*\.\s*(?:mock|doMock)\s*(?:<[^>]*>)?\s*\(/g;
  let out = "";
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(src)) != undefined) {
    const open = match.index + match[0].length - 1;
    const close = findClosingParen(src, open);
    if (close === -1) {
      continue;
    }
    let call = src.slice(match.index, close + 1);
    if (/\bjest\s*\.\s*requireActual\b/.test(call)) {
      call = call.replace(
        /\bjest\s*\.\s*requireActual\s*(<(?:[^<>]|<[^<>]*>)*>)?\s*\(/g,
        (_m, generic: string | undefined) => `__AWAIT_IMPORT_ACTUAL__${generic ?? ""}(`,
      );
      // Wrap every `__AWAIT_IMPORT_ACTUAL__(...)` call in parentheses so member access and spread
      // keep their meaning after `await` is introduced.
      let rebuilt = "";
      let pos = 0;
      const marker = "__AWAIT_IMPORT_ACTUAL__";
      for (let idx = call.indexOf(marker); idx !== -1; idx = call.indexOf(marker, pos)) {
        const parenOpen = call.indexOf("(", idx + marker.length);
        const parenClose = findClosingParen(call, parenOpen);
        rebuilt +=
          call.slice(pos, idx) +
          "(await vi.importActual" +
          call.slice(idx + marker.length, parenClose + 1) +
          ")";
        pos = parenClose + 1;
      }
      rebuilt += call.slice(pos);
      call = rebuilt;
      // Make the factory (second argument) async.
      call = call.replace(
        /(,\s*)(\((?:[^()]|\([^()]*\))*\)\s*(?::\s*[^=]+?)?=>|function\s*\()/,
        (_m, sep: string, fn: string) => `${sep}async ${fn}`,
      );
    }
    out += src.slice(last, match.index) + call;
    last = close + 1;
    re.lastIndex = close + 1;
  }
  return out + src.slice(last);
}

function addVitestTypeImport(src: string, names: Set<string>): string {
  if (names.size === 0) {
    return src;
  }
  const sorted = [...names].sort();
  const existing = /^import type \{([^}]*)\} from "vitest";$/m.exec(src);
  if (existing) {
    const merged = new Set([
      ...existing[1]!
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      ...sorted,
    ]);
    return src.replace(
      existing[0],
      `import type { ${[...merged].sort().join(", ")} } from "vitest";`,
    );
  }
  const statement = `import type { ${sorted.join(", ")} } from "vitest";\n`;
  // Insert before the first import, or after the leading comment block when there is none.
  const firstImport = /^import\s/m.exec(src);
  if (firstImport) {
    return src.slice(0, firstImport.index) + statement + src.slice(firstImport.index);
  }
  const header = /^(?:\s*(?:\/\/[^\n]*|\/\*[\s\S]*?\*\/)\n)*/.exec(src)![0];
  return `${header}\n${statement}${src.slice(header.length)}`;
}

/**
 * Jest's legacy two-parameter mock generics (`jest.fn<Return, [Args]>`) become Vitest's
 * single function-type parameter (`vi.fn<(...args: [Args]) => Return>`).
 */
function rewriteLegacyMockGenerics(src: string): string {
  const re = /\bjest\s*\.\s*(fn|Mock|SpyInstance)\s*</g;
  let out = "";
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(src)) != undefined) {
    const open = match.index + match[0].length - 1;
    let depth = 0;
    let close = -1;
    const commas: number[] = [];
    for (let i = open; i < src.length; i++) {
      const ch = src[i]!;
      if (ch === "=" && src[i + 1] === ">") {
        i++;
      } else if ("<([{".includes(ch)) {
        depth++;
      } else if (">)]}".includes(ch)) {
        depth--;
        if (depth === 0) {
          close = i;
          break;
        }
      } else if (ch === "," && depth === 1) {
        commas.push(i);
      }
    }
    if (close === -1 || commas.length !== 1) {
      continue;
    }
    const ret = src.slice(open + 1, commas[0]).trim();
    const args = src.slice(commas[0]! + 1, close).trim();
    out += `${src.slice(last, match.index)}jest.${match[1]}<(...args: ${args}) => ${ret}>`;
    last = close + 1;
    re.lastIndex = close + 1;
  }
  return out + src.slice(last);
}

export function transform(src: string): { code: string; warnings: string[] } {
  const warnings: string[] = [];
  let code = rewriteLegacyMockGenerics(src);
  code = code.replace(/@jest-environment\b/g, "@vitest-environment");
  code = code.replace(/(["'])@testing-library\/jest-dom\1/g, '"@testing-library/jest-dom/vitest"');
  code = code
    .replace(/(["'])jest-canvas-mock\1/g, '"vitest-canvas-mock"')
    .replace(/\bsetupJestCanvasMock\b/g, "setupVitestCanvasMock");

  code = rewriteMockFactories(code);

  const setTimeoutRe = /\bjest\s*\.\s*setTimeout\s*\(/;
  for (let m = setTimeoutRe.exec(code); m != undefined; m = setTimeoutRe.exec(code)) {
    const open = m.index + m[0].length - 1;
    const close = findClosingParen(code, open);
    const args = code.slice(open + 1, close);
    code = `${code.slice(0, m.index)}vi.setConfig({ testTimeout: ${args} })${code.slice(close + 1)}`;
  }

  const typeNames = new Set<string>();
  code = code.replace(
    /(^|[^\w$.])jest\s*\.\s*(MockedFunction|MockedClass|MockableFunction|SpyInstance|Mocked|Mock)\b/g,
    (_m, prefix: string, name: string) => {
      const mapped = TYPE_MAP[name]!;
      typeNames.add(mapped);
      return prefix + mapped;
    },
  );

  for (const [pattern, label] of [
    [/\bjest\s*\.\s*requireActual\b/, "jest.requireActual outside a mock factory"],
    [/\bjest\s*\.\s*requireMock\b/, "jest.requireMock"],
    [/\bjest\s*\.\s*isolateModules(?:Async)?\b/, "jest.isolateModules"],
  ] as const) {
    if (pattern.test(code)) {
      warnings.push(label);
    }
  }

  code = code.replace(/(^|[^\w$.@/'"-])jest(?=\s*\.\s*[a-zA-Z])/g, "$1vi");
  code = code
    .replace(/\bvi\.dontMock\b/g, "vi.doUnmock")
    .replace(/\b(it|test)\.failing\(/g, "$1.fails(");
  code = addDefaultToMockFactories(code, warnings);
  // `__esModule` markers only mattered for Babel's CommonJS interop.
  code = code.replace(/^[ \t]*__esModule: true,[ \t]*\n/gm, "");
  code = addVitestTypeImport(code, typeNames);
  return { code, warnings };
}

function collectFiles(target: string): string[] {
  const stat = fs.statSync(target);
  if (stat.isFile()) {
    return [target];
  }
  return fs
    .readdirSync(target, { withFileTypes: true })
    .filter((entry) => entry.name !== "node_modules" && entry.name !== "dist")
    .flatMap((entry) => {
      const full = path.join(target, entry.name);
      if (entry.isDirectory()) {
        return collectFiles(full);
      }
      return /\.test\.tsx?$/.test(entry.name) ? [full] : [];
    });
}

function main(): void {
  const args = process.argv.slice(2);
  const constructable = args.includes("--constructable");
  const targets = args.filter((arg) => arg !== "--constructable");
  if (targets.length === 0) {
    console.error(
      "Usage: yarn ts-node ci/jest-to-vitest-codemod.ts [--constructable] <file-or-dir>...",
    );
    process.exit(1);
  }
  let changed = 0;
  for (const file of targets.flatMap(collectFiles)) {
    const src = fs.readFileSync(file, "utf8");
    const result = transform(src);
    const code = constructable ? arrowImplsToFunctions(result.code) : result.code;
    const { warnings } = result;
    if (code !== src) {
      fs.writeFileSync(file, code);
      changed++;
    }
    for (const warning of warnings) {
      console.warn(`${file}: manual follow-up needed: ${warning}`);
    }
  }
  console.warn(`Rewrote ${changed} file(s).`);
}

if (require.main === module) {
  main();
}
