import test from "node:test";
import assert from "node:assert/strict";
import { chmod } from "node:fs/promises";
import { join } from "node:path";
import { analyzeUsage } from "../src/analyzer/index.js";
import { createProject } from "./helpers/project.js";

const pkg = (name, { direct = true, id = `node_modules/${name}` } = {}) => ({ id, name, direct });

async function analyzeSource(t, source, dependencies = [pkg("a")], file = "index.js") {
  const root = await createProject(t, { [file]: source });
  return analyzeUsage(root, dependencies);
}

const references = [
  ["default import", 'import a from "a";', "import"],
  ["side-effect import", 'import "a";', "import"],
  ["named re-export", 'export { x } from "a";', "re-export"],
  ["star re-export", 'export * from "a";', "re-export"],
  ["require", 'const a = require("a");', "require"],
  ["dynamic import", 'async function f() { await import("a"); }', "dynamic-import"],
  ["subpath import", 'import x from "a/lib/x.js";', "import"],
];

for (const [name, source, kind] of references) {
  test(`detects ${name}`, async (t) => {
    const { usage } = await analyzeSource(t, `\n${source}`);

    assert.deepEqual(usage, [
      {
        dependencyId: "node_modules/a",
        packageName: "a",
        status: "used",
        usageCount: 1,
        evidence: [{ file: "index.js", line: 2, kind }],
      },
    ]);
  });
}

const nonReferences = [
  ["relative import", 'import "./a"; import "../a";'],
  ["absolute path", 'require("/a");'],
  ["node: built-in", 'import "node:fs";'],
  ["bare built-in", 'import "fs";'],
  ["computed require", 'const n = "a"; require(n);'],
  ["computed dynamic import", 'const n = "a"; import(n);'],
  ["local export", "export const a = 1;"],
  ["import map specifier", 'import "#a";'],
  ["comment and string", '// require("a")\nconst s = "import a from \'a\'";'],
  ["package missing from the lockfile", 'import "zzz";'],
];

for (const [name, source] of nonReferences) {
  test(`ignores ${name}`, async (t) => {
    const { usage, scan } = await analyzeSource(t, source, [pkg("a"), pkg("fs")]);

    assert.deepEqual(usage.map((item) => item.status), ["unused", "unused"]);
    assert.equal(scan.status, "success");
  });
}

test("resolves scoped packages and their subpaths", async (t) => {
  const { usage } = await analyzeSource(t, 'import "@s/b"; import "@s/b/deep/x";', [pkg("@s/b"), pkg("@s/c")]);

  assert.deepEqual(usage.map((item) => [item.status, item.usageCount]), [["used", 2], ["unused", 0]]);
});

const syntaxCases = [
  ["a.js", 'import a from "a"; export const x = <b>{a}</b>;'],
  ["a.jsx", 'import a from "a"; export const x = <b>{a}</b>;'],
  ["a.mjs", 'import a from "a"; await a();'],
  ["a.cjs", 'const a = require("a"); return;'],
  ["a.ts", 'import a from "a"; const x = <string>a; enum E { A }'],
  ["a.ts", 'import a = require("a");'],
  ["a.ts", 'import { D } from "a"; @D() class X { constructor(@D() private y: string) {} }'],
  ["a.tsx", 'import a from "a"; export const x: JSX.Element = <b>{a as string}</b>;'],
];

for (const [file, source] of syntaxCases) {
  test(`parses ${file}: ${source.slice(0, 45)}`, async (t) => {
    const { usage, scan } = await analyzeSource(t, source, [pkg("a")], file);

    assert.deepEqual(scan.warnings, []);
    assert.equal(usage[0].status, "used");
  });
}

test("reports a malformed file and does not call packages unused", async (t) => {
  const root = await createProject(t, { "bad.js": "const = ;", "good.js": 'import "a";' });

  const { usage, scan } = await analyzeUsage(root, [pkg("a"), pkg("b")]);

  assert.deepEqual(usage.map((item) => item.status), ["used", "unknown"]);
  assert.equal(scan.status, "partial");
  assert.equal(scan.filesAnalyzed, 1);
  assert.equal(scan.filesSkipped, 1);
  assert.equal(scan.warnings[0].file, "bad.js");
});

test("is failed when no source file could be analyzed", async (t) => {
  const { scan } = await analyzeSource(t, "const = ;");

  assert.equal(scan.status, "failed");
});

test("reports usage as unknown when the project has no source files", async (t) => {
  const { usage, scan } = await analyzeSource(t, "# hi", [pkg("a")], "README.md");

  assert.equal(usage[0].status, "unknown");
  assert.equal(scan.status, "no-source");
});

test("marks unreferenced transitive packages as not-detected", async (t) => {
  const { usage } = await analyzeSource(t, "", [pkg("a", { direct: false })]);

  assert.equal(usage[0].status, "not-detected");
});

test("skips generated and vendor directories", async (t) => {
  const ignored = ["node_modules", ".git", "dist", "build", "coverage", ".next"];
  const root = await createProject(t, {
    "src/index.js": "",
    ...Object.fromEntries(ignored.map((directory) => [`${directory}/x.js`, 'import "a";'])),
  });

  const { usage, scan } = await analyzeUsage(root, [pkg("a")]);

  assert.equal(scan.filesAnalyzed, 1);
  assert.equal(usage[0].status, "unused");
});

test("orders evidence by file and line", async (t) => {
  const root = await createProject(t, {
    "src/z.js": 'import "a";',
    "src/b.js": '\nrequire("a");\nrequire("a");',
    "a.js": 'import "a";',
  });

  const { usage } = await analyzeUsage(root, [pkg("a")]);

  assert.deepEqual(usage[0].evidence.map(({ file, line }) => `${file}:${line}`), [
    "a.js:1", "src/b.js:2", "src/b.js:3", "src/z.js:1",
  ]);
});

test("maps a reference to the instance nearest to the source file", async (t) => {
  const root = await createProject(t, {
    "index.js": 'import "dup";',
    "packages/ws/index.js": 'import "dup"; import "dup/x";',
  });
  const nested = "packages/ws/node_modules/dup";

  const { usage } = await analyzeUsage(root, [pkg("dup"), pkg("dup", { id: nested })]);

  assert.deepEqual(usage.map((item) => item.usageCount), [1, 2]);
});

test("reports an unreadable directory", { skip: process.getuid?.() === 0 || process.platform === "win32" }, async (t) => {
  const root = await createProject(t, { "index.js": "", "locked/x.js": 'import "a";' });
  await chmod(join(root, "locked"), 0o000);

  const { usage, scan } = await analyzeUsage(root, [pkg("a")]);
  await chmod(join(root, "locked"), 0o755);

  assert.equal(scan.status, "partial");
  assert.equal(scan.warnings[0].file, "locked");
  assert.equal(usage[0].status, "unknown");
});

test("parses declaration files", async (t) => {
  const { scan } = await analyzeSource(t, "export const v: string;\nexport function f(): void;", [], "g.d.ts");

  assert.equal(scan.status, "success");
});

test("does not leak the absolute path of an unreadable file", { skip: process.getuid?.() === 0 || process.platform === "win32" }, async (t) => {
  const root = await createProject(t, { "x.js": "" });
  await chmod(join(root, "x.js"), 0o000);

  const { scan } = await analyzeUsage(root, []);

  assert.deepEqual(scan.warnings, [{ file: "x.js", message: "Cannot be read (EACCES)" }]);
});

test("skips very large files with a warning", async (t) => {
  const { usage, scan } = await analyzeSource(t, `import "a";${" ".repeat(1_000_000)}`);

  assert.equal(scan.status, "failed");
  assert.match(scan.warnings[0].message, /larger than 1 MB/);
  assert.equal(usage[0].status, "unknown");
});
