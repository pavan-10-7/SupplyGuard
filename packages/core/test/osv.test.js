
import test from "node:test";
import assert from "node:assert/strict";
import { scanVulnerabilities } from "../src/scanner/osv.js";

function mockFetch(results) {
  return async (url, options) => {
    assert.equal(url, "https://api.osv.dev/v1/querybatch");
    assert.equal(options.method, "POST");

    return {
      ok: true,
      status: 200,
      json: async () => ({ results }),
    };
  };
}

test("queries unique npm dependencies", async () => {
  let receivedQueries;

  const fetchImpl = async (_url, options) => {
    receivedQueries = JSON.parse(options.body).queries;

    return {
      ok: true,
      status: 200,
      json: async () => ({
        results: [{ vulns: [] }, { vulns: [] }],
      }),
    };
  };

  const dependencies = [
    { id: "dep-1", name: "express", version: "4.17.1" },
    { id: "dep-2", name: "lodash", version: "4.17.20" },
    { id: "dep-3", name: "express", version: "4.17.1" },
  ];

  const report = await scanVulnerabilities(dependencies, {
    fetchImpl,
  });

  assert.equal(receivedQueries.length, 2);
  assert.equal(report.scannedCount, 2);
  assert.equal(report.status, "success");
});

test("detects and normalizes vulnerabilities", async () => {
  const fetchImpl = mockFetch([
    {
      vulns: [
        {
          id: "GHSA-example",
          summary: "Example vulnerability",
          aliases: ["CVE-2025-12345"],
          database_specific: { severity: "HIGH" },
          references: [{ url: "https://example.com/advisory" }],
        },
      ],
    },
  ]);

  const report = await scanVulnerabilities([
    { id: "dep-1", name: "express", version: "4.17.1" },
  ], { fetchImpl });

  assert.equal(report.vulnerabilityCount, 1);
  assert.equal(report.results[0].vulnerabilities[0].id, "GHSA-example");
  assert.equal(
    report.results[0].vulnerabilities[0].severity,
    "HIGH"
  );
  assert.deepEqual(
    report.results[0].vulnerabilities[0].aliases,
    ["CVE-2025-12345"]
  );
});

test("handles dependencies without vulnerabilities", async () => {
  const report = await scanVulnerabilities(
    [{ id: "dep-1", name: "lodash", version: "4.17.20" }],
    { fetchImpl: mockFetch([{}]) }
  );

  assert.equal(report.status, "success");
  assert.equal(report.vulnerabilityCount, 0);
  assert.deepEqual(report.results[0].vulnerabilities, []);
});

test("handles API failures without reporting a clean scan", async () => {
  const fetchImpl = async () => {
    throw new Error("Network unavailable");
  };

  const report = await scanVulnerabilities(
    [{ id: "dep-1", name: "express", version: "4.17.1" }],
    { fetchImpl }
  );

  assert.equal(report.status, "failed");
  assert.equal(report.errors.length, 1);
  assert.equal(report.results[0].scanStatus, "failed");
});
