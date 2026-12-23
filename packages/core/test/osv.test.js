import test from "node:test";
import assert from "node:assert/strict";
import { scanVulnerabilities } from "../src/scanner/osv.js";
import { createFakeOsv, dependency, jsonResponse } from "./helpers/osv.js";

test("sends only name, ecosystem and version for each package", async () => {
  const osv = createFakeOsv();

  await scanVulnerabilities([{ ...dependency("a"), paths: [["secret"]] }], osv);

  assert.equal(osv.calls[0].url, "https://api.osv.dev/v1/querybatch");
  assert.deepEqual(osv.calls[0].body, {
    queries: [{ package: { name: "a", ecosystem: "npm" }, version: "1.0.0" }],
  });
  assert.ok(osv.calls[0].signal instanceof AbortSignal);
});

test("queries a repeated package once and gives every instance the result", async () => {
  const osv = createFakeOsv({ vulnsByPackage: { "dup@1.0.0": ["GHSA-1"] } });

  const report = await scanVulnerabilities([dependency("x", "dup"), dependency("y", "dup")], osv);

  assert.equal(osv.batches()[0].body.queries.length, 1);
  assert.deepEqual(report.results.map((r) => [r.dependencyId, r.vulnerabilities[0].id]), [
    ["x", "GHSA-1"],
    ["y", "GHSA-1"],
  ]);
  assert.equal(report.queryCount, 1);
  assert.equal(report.vulnerabilityCount, 2);
  assert.equal(report.uniqueVulnerabilityCount, 1);
});

test("fetches each advisory once and normalizes it", async () => {
  const osv = createFakeOsv({
    vulnsByPackage: { "a@1.0.0": ["GHSA-1"], "b@1.0.0": ["GHSA-1"] },
    advisories: {
      "GHSA-1": {
        id: "GHSA-1",
        summary: "Bad",
        details: "Very bad",
        aliases: ["CVE-1"],
        published: "2025-01-01T00:00:00Z",
        modified: "2025-01-02T00:00:00Z",
        database_specific: { severity: "MODERATE" },
        severity: [{ type: "CVSS_V3", score: "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H" }],
        references: [{ type: "WEB", url: "https://example.com" }],
        affected: [
          { package: { name: "a", ecosystem: "npm" }, ranges: [{ type: "SEMVER", events: [{ introduced: "0" }, { fixed: "1.0.1" }] }] },
          { package: { name: "a", ecosystem: "PyPI" } },
        ],
      },
    },
  });

  const report = await scanVulnerabilities([dependency("a"), dependency("b")], osv);
  const [record] = report.results[0].vulnerabilities;

  assert.equal(osv.calls.filter((call) => call.url.endsWith("/vulns/GHSA-1")).length, 1);
  assert.equal(record.severity, "MODERATE");
  assert.equal(record.severitySource, "database");
  assert.equal(record.cvss.length, 1);
  assert.deepEqual(record.aliases, ["CVE-1"]);
  assert.equal(record.affected.length, 1);
  assert.deepEqual(record.fixedVersions, ["1.0.1"]);
  assert.deepEqual(report.results[1].vulnerabilities[0].affected, []);
});

test("reports a clean result as success with zero vulnerabilities", async () => {
  const report = await scanVulnerabilities([dependency("a")], createFakeOsv());

  assert.equal(report.status, "success");
  assert.equal(report.scannedCount, 1);
  assert.equal(report.vulnerabilityCount, 0);
  assert.deepEqual(report.results[0].vulnerabilities, []);
});

test("succeeds without any request when there are no dependencies", async () => {
  const osv = createFakeOsv();

  const report = await scanVulnerabilities([], osv);

  assert.equal(report.status, "success");
  assert.equal(osv.calls.length, 0);
});

for (const [count, expected] of [[2, [2]], [3, [2, 1]], [4, [2, 2]]]) {
  test(`splits ${count} queries into batches of two`, async () => {
    const osv = createFakeOsv();
    const dependencies = Array.from({ length: count }, (_, i) => dependency(`p${i}`));

    await scanVulnerabilities(dependencies, { ...osv, batchSize: 2 });

    assert.deepEqual(osv.batches().map((call) => call.body.queries.length), expected);
  });
}

const batchFailures = [
  ["HTTP error", () => jsonResponse({}, 503), /HTTP 503/],
  ["invalid JSON", () => jsonResponse("<html>"), /invalid JSON/],
  ["missing results", () => jsonResponse({ nope: true }), /unexpected response/],
  ["wrong result count", () => jsonResponse({ results: [] }), /unexpected response/],
  ["malformed vulns", () => jsonResponse({ results: [{ vulns: [{}] }] }), /unexpected response/],
  ["network error", () => { throw new TypeError("fetch failed", { cause: { code: "ENOTFOUND" } }); }, /could not be reached \(ENOTFOUND\)/],
];

for (const [name, onBatch, message] of batchFailures) {
  test(`marks the scan failed on ${name}`, async () => {
    const report = await scanVulnerabilities([dependency("a")], createFakeOsv({ onBatch }));

    assert.equal(report.status, "failed");
    assert.equal(report.scannedCount, 0);
    assert.equal(report.results[0].vulnerabilities, null);
    assert.equal(report.errors.length, 1);
    assert.match(report.errors[0].message, message);
  });
}

test("times out slow requests", async () => {
  const onBatch = (_body, _index, { signal }) =>
    new Promise((_, reject) => {
      const keepAlive = setTimeout(() => {}, 1000);
      signal.addEventListener("abort", () => { clearTimeout(keepAlive); reject(signal.reason); });
    });

  const report = await scanVulnerabilities([dependency("a")], { ...createFakeOsv({ onBatch }), timeoutMs: 5 });

  assert.equal(report.status, "failed");
  assert.match(report.errors[0].message, /timed out after 5 ms/);
});

test("is partial when some batches fail, keeping the others", async () => {
  const osv = createFakeOsv({
    vulnsByPackage: { "b@1.0.0": ["GHSA-1"] },
    onBatch: (_body, index) => (index === 0 ? jsonResponse({}, 500) : null),
  });

  const report = await scanVulnerabilities([dependency("a"), dependency("b")], { ...osv, batchSize: 1 });

  assert.equal(report.status, "partial");
  assert.equal(report.scannedCount, 1);
  assert.equal(report.vulnerabilityCount, 1);
  assert.deepEqual(report.errors[0].packages, ["a@1.0.0"]);
});

test("keeps the vulnerability when its details cannot be fetched", async () => {
  const osv = createFakeOsv({
    vulnsByPackage: { "a@1.0.0": ["GHSA-1"] },
    onAdvisory: () => jsonResponse({}, 500),
  });

  const report = await scanVulnerabilities([dependency("a")], osv);

  assert.equal(report.status, "partial");
  assert.equal(report.results[0].vulnerabilities[0].id, "GHSA-1");
  assert.equal(report.results[0].vulnerabilities[0].severity, "UNKNOWN");
  assert.equal(report.errors[0].stage, "advisory");
});

test("follows pagination", async () => {
  const osv = createFakeOsv({
    onBatch: (body) =>
      jsonResponse({
        results: [
          body.queries[0].page_token
            ? { vulns: [{ id: "GHSA-2" }] }
            : { vulns: [{ id: "GHSA-1" }], next_page_token: "next" },
        ],
      }),
  });

  const report = await scanVulnerabilities([dependency("a")], osv);

  assert.deepEqual(report.results[0].vulnerabilities.map((v) => v.id), ["GHSA-1", "GHSA-2"]);
});

test("reports packages without a version as not scanned", async () => {
  const report = await scanVulnerabilities(
    [dependency("a"), { id: "git", name: "git", version: null }],
    createFakeOsv()
  );

  assert.equal(report.status, "partial");
  assert.match(report.errors[0].message, /no installed version/);
  assert.equal(report.results[1].vulnerabilities, null);
});

test("rejects invalid options", async () => {
  await assert.rejects(scanVulnerabilities([], { batchSize: 0 }), RangeError);
  await assert.rejects(scanVulnerabilities([], { timeoutMs: -1 }), RangeError);
});

test("is failed when no dependency could be queried", async () => {
  const report = await scanVulnerabilities([{ id: "git", name: "git", version: null }], createFakeOsv());

  assert.equal(report.status, "failed");
});

test("does not send local packages to OSV", async () => {
  const osv = createFakeOsv();

  const report = await scanVulnerabilities([{ ...dependency("private-lib"), local: true }], osv);

  assert.equal(osv.calls.length, 0);
  assert.equal(report.status, "success");
  assert.equal(report.results[0].vulnerabilities, null);
});

test("drops malformed parts of an advisory without failing the scan", async () => {
  const osv = createFakeOsv({
    vulnsByPackage: { "a@1.0.0": ["GHSA-1"] },
    advisories: {
      "GHSA-1": {
        id: "GHSA-1", summary: { x: 1 }, aliases: [null, "CVE-1"], references: [null, { url: "https://example.com" }],
        affected: [null, { package: { name: "a", ecosystem: "npm" }, ranges: [null, { events: [null] }] }], severity: [null],
      },
    },
  });

  const report = await scanVulnerabilities([dependency("a")], osv);
  const [record] = report.results[0].vulnerabilities;

  assert.equal(record.summary, null);
  assert.deepEqual(record.aliases, ["CVE-1"]);
  assert.equal(record.references.length, 1);
  assert.equal(record.severity, "UNKNOWN");
});
