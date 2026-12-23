import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ScanError, validateReport } from "@supplyguard/core";
import { runScan } from "../src/run-scan.js";

// Has no dependencies, so no OSV request is made.
async function createProject(t, source) {
  const directory = await mkdtemp(join(tmpdir(), "supplyguard-run-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const manifest = { name: "empty", version: "1.0.0" };
  await writeFile(join(directory, "package.json"), JSON.stringify(manifest));
  await writeFile(join(directory, "package-lock.json"), JSON.stringify({ ...manifest, lockfileVersion: 3, packages: { "": manifest } }));
  await writeFile(join(directory, "index.js"), source);
  return directory;
}

test("returns a valid report from the worker", async (t) => {
  const report = await runScan(await createProject(t, "export default 1;"));

  assert.deepEqual(validateReport(report), []);
  assert.equal(report.usageScan.filesAnalyzed, 1);
});

test("passes on why a project cannot be scanned", async () => {
  const fixture = fileURLToPath(new URL("../../../fixtures/malformed-lockfile", import.meta.url));

  await assert.rejects(runScan(fixture), (error) => error instanceof ScanError && /not valid JSON/.test(error.message));
});

test("stops scans that take too long", async (t) => {
  const project = await createProject(t, "export default 1;");

  await assert.rejects(runScan(project, { timeoutMs: 1 }), { code: "SCAN_TIMEOUT" });
});

test("survives a scan that runs out of memory", async (t) => {
  const project = await createProject(t, "a;".repeat(450_000));

  await assert.rejects(runScan(project, { maxMemoryMb: 48 }), { code: "SCAN_TOO_LARGE" });
});
