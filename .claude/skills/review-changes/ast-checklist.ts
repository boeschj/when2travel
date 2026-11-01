#!/usr/bin/env bun
// Phase 2 enumerator — the coverage manifest for a review. Lists EVERY file the
// change touched (all extensions), and for the ones the TypeScript compiler can
// parse, breaks them into reviewable units (function / method / class / arrow-fn
// component) with file:line. Files it can't parse are listed for whole-file
// review. `count` is the coverage contract: every file in the manifest must get
// a verdict. Runs under bun (first-class TS); uses the project's installed
// TypeScript compiler API — no new dependency.
//
// File-list resolution, in priority order:
//   1. explicit path args:            bun ast-checklist.ts a.tsx b.css
//   2. newline list on stdin:         touched-files.sh | bun ast-checklist.ts
//   3. REVIEW_BASE=<ref> (git diff):  REVIEW_BASE=origin/main bun ast-checklist.ts
//   4. working tree (unstaged + staged) git changes
import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

type TypeScriptApi = typeof import("typescript");

// Optional, and resolved from the project under review (cwd), not this script's
// location — so the globally-installed walker still finds the project's compiler.
// A non-TS project (or one without `typescript`) drops every file to whole-file
// review.
function loadTypeScript(): TypeScriptApi | null {
  try {
    const requireFromProject = createRequire(join(process.cwd(), "package.json"));
    const compiler: TypeScriptApi = requireFromProject("typescript");
    return compiler;
  } catch {
    return null;
  }
}

interface Unit {
  file: string;
  name: string;
  kind: "function" | "method" | "class";
  line: number;
}

const TS_FILE = /\.(ts|tsx|mts|cts)$/;

function clean(list: string[]): string[] {
  return list.map(entry => entry.trim()).filter(Boolean);
}

function fromArgs(): string[] {
  return clean(process.argv.slice(2).filter(arg => !arg.startsWith("-")));
}

function fromStdin(): string[] {
  if (process.stdin.isTTY) {
    return [];
  }
  try {
    return clean(readFileSync(0, "utf8").split("\n"));
  } catch {
    return [];
  }
}

function fromGit(): string[] {
  const base = process.env.REVIEW_BASE;
  const command = base
    ? `git diff --name-only --diff-filter=ACMR ${base}...HEAD`
    : `git diff --name-only --diff-filter=ACMR HEAD; git diff --name-only --diff-filter=ACMR --staged`;
  try {
    return clean(execSync(command, { encoding: "utf8" }).split("\n"));
  } catch {
    return [];
  }
}

function resolveTouchedFiles(): string[] {
  const explicit = fromArgs();
  const piped = explicit.length > 0 ? [] : fromStdin();
  const tracked = explicit.length > 0 || piped.length > 0 ? [] : fromGit();
  const candidates = [...explicit, ...piped, ...tracked];
  const unique = candidates.filter((file, index, all) => all.indexOf(file) === index);
  return unique.filter(file => existsSync(file));
}

function parseUnits(ts: TypeScriptApi, file: string): Unit[] {
  const source = readFileSync(file, "utf8");
  const scriptKind = file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sourceFile = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, scriptKind);
  const units: Unit[] = [];

  const visit = (node: ts.Node): void => {
    let name: string | undefined;
    let kind: Unit["kind"] | undefined;

    if (ts.isFunctionDeclaration(node) && node.name) {
      name = node.name.text;
      kind = "function";
    } else if (ts.isMethodDeclaration(node) && ts.isIdentifier(node.name)) {
      name = node.name.text;
      kind = "method";
    } else if (
      ts.isVariableDeclaration(node) &&
      node.initializer &&
      (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer)) &&
      ts.isIdentifier(node.name)
    ) {
      name = node.name.text;
      kind = "function";
    } else if (ts.isClassDeclaration(node) && node.name) {
      name = node.name.text;
      kind = "class";
    }

    if (name && kind) {
      const line = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;
      units.push({ file, name, kind, line });
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return units;
}

const ts = loadTypeScript();
const files = resolveTouchedFiles();
const units: Unit[] = [];
const parseable: string[] = [];
const fileLevel: string[] = [];

for (const file of files) {
  if (ts === null || !TS_FILE.test(file)) {
    fileLevel.push(file);
    continue;
  }
  try {
    units.push(...parseUnits(ts, file));
    parseable.push(file);
  } catch {
    fileLevel.push(file);
  }
}

const manifest = {
  files,
  count: files.length,
  parseable,
  unitCount: units.length,
  units,
  fileLevel,
};

process.stdout.write(JSON.stringify(manifest, null, 2) + "\n");
