import test from "node:test";
import assert from "node:assert/strict";
import { scan, validateReport } from "../src/index.js";
import { createNpmProject } from "./helpers/project.js";
import { createFakeOsv, jsonResponse } from "./helpers/osv.js";

const packages = {
  "": { dependencies: { a: "1", b: "1" } },
  "node_modules/a": { version: "1.0.0", dependencies: { c: "1" } },
  "node_modules/b": { version: "1.0.0" },
  "node_modules/c": { version: "1.0.0" },
};

const createVulnerableOsv = () =>
  createFakeOsv({
    vulnsByPackage: { "a@1.0.0": ["GHSA-a"], "b@1.0.0": ["GHSA-b"], "c@1.0.0": ["GHSA-c"] },
    advisories: Object.fromEntries(
      ["a", "b", "c"].map((name) => [`GHSA-${name}`, { id: `GHSA-${name}`, database_specific: { severity: "MODERATE" } }])
    ),
  });

test("runs the full pipeline and ranks findings by context", async (t) => {
  const root = await createNpmProject(t, packages, { "index.js": 'import "a";' });

  const report = await scan(root, { osv: createVulnerableOsv() });

  assert.deepEqual(validateReport(report), []);
  assert.deepEqual(
    report.findings.map((f) => [f.packageName, f.riskScore, f.evidence.usageStatus]),
    [["a", 70, "used"], ["b", 50, "unused"], ["c", 45, "not-detected"]]
  );
  assert.ok(Object.values(report.timings).every(Number.isInteger));
});

test("never presents a failed OSV lookup as clean, and keeps other results", async (t) => {
  const root = await createNpmProject(t, packages, { "index.js": 'import "a";' });

  const report = await scan(root, { osv: createFakeOsv({ onBatch: () => jsonResponse({}, 500) }) });

  assert.equal(report.summary.vulnerabilityScanStatus, "failed");
  assert.equal(report.dependencies.length, 3);
  assert.equal(report.usage[0].status, "used");
  assert.deepEqual(validateReport(report), []);
});

test("handles a project with no dependencies", async (t) => {
  const root = await createNpmProject(t, { "": {} });

  const report = await scan(root, { osv: createFakeOsv() });

  assert.equal(report.summary.dependencyCount, 0);
  assert.equal(report.summary.vulnerabilityScanStatus, "success");
  assert.deepEqual(validateReport(report), []);
});

test("includes the absolute path only when asked", async (t) => {
  const root = await createNpmProject(t, { "": {} });

  const shared = await scan(root, { osv: createFakeOsv() });
  const local = await scan(root, { osv: createFakeOsv(), includeAbsolutePath: true });

  assert.ok(!JSON.stringify(shared).includes(root));
  assert.equal(local.project.path, root);
});

test("validateReport explains what is wrong", async (t) => {
  const root = await createNpmProject(t, packages);
  const report = await scan(root, { osv: createVulnerableOsv() });
  const summary = { ...report.summary, vulnerabilityCount: 9 };

  assert.match(validateReport(null)[0], /JSON object/);
  assert.match(validateReport({ ...report, schemaVersion: "1.0" })[0], /schemaVersion/);
  assert.match(validateReport({ ...report, findings: undefined })[0], /findings must be a list/);
  assert.match(validateReport({ ...report, dependencies: [{}] })[0], /dependencies\[0\]/);
  assert.match(validateReport({ ...report, vulnerabilityScan: null })[0], /vulnerabilityScan/);
  assert.match(validateReport({ ...report, summary })[0], /vulnerabilityCount/);
  assert.match(validateReport({ ...report, dependencies: [], summary: { ...report.summary, dependencyCount: 0 } })[0], /unknown dependency/);
});

test("validateReport rejects items that would break a consumer", async (t) => {
  const root = await createNpmProject(t, packages, { "index.js": 'import "a";' });
  const report = await scan(root, { osv: createVulnerableOsv() });
  const change = (field, overrides) => ({
    ...report,
    [field]: [{ ...report[field][0], ...overrides }, ...report[field].slice(1)],
  });

  const broken = [
    change("vulnerabilities", { fixedVersions: "1.0.0" }),
    change("vulnerabilities", { details: {} }),
    change("dependencies", { paths: [["ghost"]] }),
    change("dependencies", { dependsOn: ["ghost"] }),
    change("dependencies", { paths: [null] }),
    change("dependencies", { version: { a: 1 } }),
    change("vulnerabilities", { references: [null] }),
    change("vulnerabilities", { summary: { a: 1 } }),
    change("usage", { evidence: [null] }),
    change("findings", { rationale: [null] }),
    { ...report, project: { ...report.project, name: { a: 1 } } },
    { ...report, vulnerabilityScan: { ...report.vulnerabilityScan, errors: [null] } },
    { ...report, usageScan: { ...report.usageScan, warnings: [null] } },
  ];

  for (const item of broken) assert.notDeepEqual(validateReport(item), []);
});
