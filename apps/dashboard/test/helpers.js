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
      severity: "HIGH", summary: "Example advisory", details: "Longer text", fixedVersions: ["1.0.1"], aliases: ["CVE-0000-0001"],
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
    summary: { dependencyCount: deps.length, vulnerabilityCount: vulns.length, findingCount: findings.length,
      vulnerabilityScanStatus: vulnerabilityScan?.status ?? "success", usageScanStatus: usageScan?.status ?? "success",
    },
  };
}

export const createLargeReport = (count) =>
  createReport({ dependencies: Array.from({ length: count }, (_, i) => dependency(`lib-${i}`)), vulnerabilities: [] });

export const createScan = (id, report, overrides = {}) => ({
  id, projectPath: "/work/test-project", projectName: report.project.name, projectVersion: "1.0.0",
  scannedAt: report.project.scannedAt, summary: report.summary, levels: { CRITICAL: 0, HIGH: report.findings.length, MEDIUM: 0, LOW: 0 },
  findingIds: report.findings.map(({ findingId }) => findingId), ...overrides,
});

/** Stands in for the local server. `routes` maps "METHOD /path" to data, or to a function that may throw. */
export function mockServer(routes) {
  const calls = [];
  globalThis.fetch = async (url, { method = "GET", body } = {}) => {
    const key = `${method} ${decodeURIComponent(String(url).replace("/api", ""))}`;
    calls.push({ key, body: body && JSON.parse(body) });
    if (!(key in routes)) return Response.json({ success: false, data: null, error: `No route ${key}` }, { status: 404 });
    try {
      const route = routes[key];
      const data = typeof route === "function" ? await route() : route;
      return Response.json({ success: true, data, error: null });
    } catch (error) {
      return Response.json({ success: false, data: null, error: error.message }, { status: 422 });
    }
  };
  return calls;
}
