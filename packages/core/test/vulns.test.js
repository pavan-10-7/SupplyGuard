import test from "node:test";
import assert from "node:assert/strict";
import { matchVulnerabilities } from "../src/vulns/index.js";
import { createFakeOsv, dependency, jsonResponse } from "./helpers/osv.js";

test("returns one record per vulnerability and dependency instance", async () => {
  const osv = createFakeOsv({
    vulnsByPackage: { "dup@1.0.0": ["GHSA-1"] },
    advisories: { "GHSA-1": { id: "GHSA-1", aliases: ["CVE-1"], database_specific: { severity: "HIGH" } } },
  });

  const { vulnerabilities, scan } = await matchVulnerabilities(
    [dependency("x", "dup"), dependency("y", "dup")],
    osv
  );

  assert.deepEqual(vulnerabilities.map((v) => v.dependencyId), ["x", "y"]);
  assert.equal(vulnerabilities[0].packageName, "dup");
  assert.equal(vulnerabilities[0].severity, "HIGH");
  assert.deepEqual(vulnerabilities[0].aliases, ["CVE-1"]);
  assert.equal(scan.vulnerabilityCount, vulnerabilities.length);
});

test("passes scan failures through", async () => {
  const { vulnerabilities, scan } = await matchVulnerabilities(
    [dependency("a")],
    createFakeOsv({ onBatch: () => jsonResponse({}, 500) })
  );

  assert.deepEqual(vulnerabilities, []);
  assert.equal(scan.status, "failed");
  assert.equal(scan.errors.length, 1);
});
