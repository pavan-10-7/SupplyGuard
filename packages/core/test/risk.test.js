
import test from "node:test";
import assert from "node:assert/strict";
import { scoreFindings } from "../src/risk/index.js";

const dependencies = [
  {
    id: "dep-1",
    name: "express",
    version: "4.17.1",
    direct: true,
  },
  {
    id: "dep-2",
    name: "lodash",
    version: "4.17.20",
    direct: false,
  },
];

const vulnerabilities = [
  {
    id: "GHSA-123",
    dependencyId: "dep-1",
    severity: "HIGH",
    summary: "Example vulnerability",
    aliases: ["CVE-2025-1234"],
    references: [],
  },
  {
    id: "GHSA-456",
    dependencyId: "dep-2",
    severity: "LOW",
    summary: "Another vulnerability",
  },
];

test("generates contextual risk findings", () => {
  const findings = scoreFindings({
    dependencies,
    vulnerabilities,
    usage: [
      {
        dependencyId: "dep-1",
        status: "used",
        usageCount: 3,
      },
    ],
  });

  assert.equal(findings.length, 2);
  assert.ok(findings[0].riskScore > findings[1].riskScore);
});

test("increases risk for actively used direct dependencies", () => {
  const findings = scoreFindings({
    dependencies,
    vulnerabilities: [vulnerabilities[0]],
    usage: [
      {
        dependencyId: "dep-1",
        status: "used",
        usageCount: 3,
      },
    ],
  });

  assert.equal(findings[0].riskScore, 95);
  assert.equal(findings[0].riskLevel, "CRITICAL");
});

test("handles missing dependencies safely", () => {
  const findings = scoreFindings({
    dependencies: [],
    vulnerabilities,
    usage: [],
  });

  assert.equal(findings.length, 0);
});

test("handles unknown severity", () => {
  const findings = scoreFindings({
    dependencies: [dependencies[0]],
    vulnerabilities: [
      {
        id: "GHSA-789",
        dependencyId: "dep-1",
      },
    ],
    usage: [],
  });

  assert.equal(findings.length, 1);
  assert.equal(findings[0].severity, "UNKNOWN");
  assert.ok(findings[0].riskScore >= 0);
  assert.ok(findings[0].riskScore <= 100);
});

test("sorts findings by descending risk score", () => {
  const findings = scoreFindings({
    dependencies,
    vulnerabilities,
    usage: [],
  });

  assert.ok(
    findings[0].riskScore >= findings[1].riskScore
  );
});
