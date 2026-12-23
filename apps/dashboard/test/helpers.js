import { scoreFindings, RISK_FORMULA_VERSION } from "@supplyguard/core/risk";
import { SCHEMA_VERSION } from "@supplyguard/core/schema";

const dependency = (name, overrides = {}) => ({
  id: `node_modules/${name}`, name, version: "1.0.0", direct: true, dev: false, optional: false, local: false,
  reachable: true, depth: 1, dependsOn: [], dependedOnBy: [], paths: [[`node_modules/${name}`]], pathCount: 1,
  ...overrides,
});

/** A small valid report: "app-lib" (direct, used) depends on vulnerable "deep-lib". */
export function createReport({ dependencies, vulnerabilities, vulnerabilityScan, usageScan } = {}) {
  const deps = dependencies ?? [
    dependency("app-lib", { dependsOn: ["node_modules/deep-lib"] }),
    dependency("deep-lib", {
      direct: false, depth: 2, dependedOnBy: ["node_modules/app-lib"],
      paths: [["node_modules/app-lib", "node_modules/deep-lib"]],
    }),
    dependency("quiet-lib"),
  ];
  const vulns = vulnerabilities ?? [
    {
      id: "GHSA-test", dependencyId: "node_modules/deep-lib", packageName: "deep-lib", version: "1.0.0",
      severity: "HIGH", summary: "Example advisory", aliases: ["CVE-0000-0001"],
      references: [{ type: "WEB", url: "https://example.com/a" }, { type: "WEB", url: "javascript:alert(1)" }],
    },
  ];
  const usage = deps.map(({ id, name }) => {
    const evidence = name === "app-lib" ? [{ file: "src/index.js", line: 3, kind: "import" }] : [];
    return { dependencyId: id, packageName: name, status: evidence.length ? "used" : "unknown", usageCount: evidence.length, evidence };
  });
  const findings = scoreFindings({ dependencies: deps, vulnerabilities: vulns, usage });

  return {
    schemaVersion: SCHEMA_VERSION,
    riskFormulaVersion: RISK_FORMULA_VERSION,
    project: { name: "test-project", version: "1.0.0", path: "test-project", scannedAt: "2026-01-01T00:00:00.000Z" },
    dependencies: deps,
    vulnerabilities: vulns,
    vulnerabilityScan: {
      status: "success", queryCount: deps.length, scannedCount: deps.length, errors: [],
      vulnerabilityCount: vulns.length, uniqueVulnerabilityCount: vulns.length, ...vulnerabilityScan,
    },
    usage,
    usageScan: { status: "success", filesAnalyzed: 1, filesSkipped: 0, warnings: [], ...usageScan },
    findings,
    summary: { dependencyCount: deps.length, vulnerabilityCount: vulns.length, findingCount: findings.length },
  };
}

export const createLargeReport = (count) =>
  createReport({ dependencies: Array.from({ length: count }, (_, i) => dependency(`lib-${i}`)), vulnerabilities: [] });
