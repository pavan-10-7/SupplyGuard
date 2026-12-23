import test from "node:test";
import assert from "node:assert/strict";
import { scoreFindings } from "../src/risk/index.js";

function scoreOne({ severity, direct = true, usage, vulnerabilities } = {}) {
  const dependency = { id: "pkg@1.0.0", name: "pkg", version: "1.0.0", direct };
  return scoreFindings({
    dependencies: [dependency],
    vulnerabilities: vulnerabilities ?? [
      { id: "GHSA-1", dependencyId: dependency.id, severity },
    ],
    usage: usage ? [{ dependencyId: dependency.id, ...usage }] : [],
  });
}

const sumDeltas = (finding) =>
  finding.rationale.reduce((total, { delta }) => total + delta, 0);

const severityCases = [
  ["CRITICAL", 85, "CRITICAL"],
  ["HIGH", 70, "HIGH"],
  ["MODERATE", 45, "MEDIUM"],
  ["medium", 45, "MEDIUM"],
  ["LOW", 20, "LOW"],
  ["UNKNOWN", 30, "LOW"],
  [undefined, 30, "LOW"],
  ["not-a-severity", 30, "LOW"],
];

for (const [severity, score, level] of severityCases) {
  test(`scores a transitive ${severity} vulnerability as ${score} (${level})`, () => {
    const [finding] = scoreOne({ severity, direct: false });

    assert.equal(finding.riskScore, score);
    assert.equal(finding.riskLevel, level);
  });
}

const contextCases = [
  ["direct, used", true, { status: "used", usageCount: 1 }, 70],
  ["direct, unused", true, { status: "unused", usageCount: 0 }, 50],
  ["direct, unknown", true, { status: "unknown" }, 60],
  ["direct, not-detected", true, { status: "not-detected" }, 60],
  ["direct, no usage record", true, undefined, 60],
  ["transitive, used", false, { status: "used", usageCount: 1 }, 55],
  ["transitive, unused", false, { status: "unused", usageCount: 0 }, 45],
  ["exactly five references", true, { status: "used", usageCount: 5 }, 70],
  ["six references", true, { status: "used", usageCount: 6 }, 75],
];

for (const [name, direct, usage, score] of contextCases) {
  test(`applies context adjustments: ${name}`, () => {
    const [finding] = scoreOne({ severity: "MEDIUM", direct, usage });

    assert.equal(finding.riskScore, score);
    assert.equal(finding.baseScore + sumDeltas(finding), score);
  });
}

test("clamps at 100 and records the clamp so the score can be reproduced", () => {
  const [finding] = scoreOne({
    severity: "CRITICAL",
    usage: { status: "used", usageCount: 6 },
  });

  assert.equal(finding.riskScore, 100);
  assert.equal(finding.baseScore, 90);
  assert.equal(finding.baseScore + sumDeltas(finding), 100);
  assert.equal(finding.rationale.at(-1).factor, "clamp");
});

test("gives every rationale entry a factor, delta and reason", () => {
  const [finding] = scoreOne({ severity: "HIGH" });

  for (const entry of finding.rationale) {
    assert.equal(typeof entry.factor, "string");
    assert.equal(typeof entry.delta, "number");
    assert.equal(typeof entry.reason, "string");
  }
});

test("reports a vulnerability once per dependency", () => {
  const record = { id: "GHSA-1", dependencyId: "pkg@1.0.0", severity: "HIGH" };

  const findings = scoreOne({ vulnerabilities: [record, { ...record }] });

  assert.equal(findings.length, 1);
});

test("keeps one finding per dependency when they share a vulnerability", () => {
  const findings = scoreFindings({
    dependencies: [
      { id: "a", name: "pkg", version: "1.0.0", direct: true },
      { id: "b", name: "pkg", version: "1.0.0", direct: false },
    ],
    vulnerabilities: [
      { id: "GHSA-1", dependencyId: "a", severity: "HIGH" },
      { id: "GHSA-1", dependencyId: "b", severity: "HIGH" },
    ],
  });

  assert.deepEqual(findings.map((f) => f.dependencyId), ["a", "b"]);
});

test("keeps source severity separate from the contextual level", () => {
  const [finding] = scoreOne({ severity: "HIGH", usage: { status: "used", usageCount: 1 } });

  assert.equal(finding.severity, "HIGH");
  assert.equal(finding.riskLevel, "CRITICAL");
});

test("returns identical output for identical input", () => {
  const input = { severity: "HIGH", usage: { status: "used", usageCount: 2 } };

  assert.deepEqual(scoreOne(input), scoreOne(input));
});

test("treats null usage as unknown", () => {
  const [finding] = scoreFindings({
    dependencies: [{ id: "a", name: "pkg", version: "1.0.0", direct: true }],
    vulnerabilities: [{ id: "GHSA-1", dependencyId: "a", severity: "HIGH" }],
    usage: null,
  });

  assert.equal(finding.riskScore, 85);
  assert.equal(finding.evidence.usageStatus, "unknown");
});
