import test from "node:test";
import assert from "node:assert/strict";
import { normalizeSeverity } from "../src/scanner/severity.js";

const v3 = (metrics) => ({ severity: [{ type: "CVSS_V3", score: `CVSS:3.1/${metrics}` }] });

// Expected bands come from the CVSS v3.1 specification's published base scores.
const cases = [
  ["database label", { database_specific: { severity: "low" } }, "LOW", "database"],
  ["9.8 vector", v3("AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H"), "CRITICAL", "cvss"],
  ["7.5 vector", v3("AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:H"), "HIGH", "cvss"],
  ["6.1 scope-changed vector", v3("AV:N/AC:L/PR:N/UI:R/S:C/C:L/I:L/A:N"), "MEDIUM", "cvss"],
  ["3.7 vector", v3("AV:N/AC:H/PR:N/UI:N/S:U/C:L/I:N/A:N"), "LOW", "cvss"],
  ["zero-impact vector", v3("AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:N"), "UNKNOWN", "none"],
  ["malformed vector", v3("AV:N"), "UNKNOWN", "none"],
  ["CVSS v4 only", { severity: [{ type: "CVSS_V4", score: "CVSS:4.0/AV:N" }] }, "UNKNOWN", "none"],
  ["unrecognized label", { database_specific: { severity: "spicy" } }, "UNKNOWN", "none"],
  ["nothing", {}, "UNKNOWN", "none"],
];

for (const [name, advisory, severity, severitySource] of cases) {
  test(`normalizes severity: ${name}`, () => {
    assert.deepEqual(normalizeSeverity(advisory), { severity, severitySource });
  });
}
