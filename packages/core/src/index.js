import { basename, resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { parseLockfile } from "./parser/index.js";
import { matchVulnerabilities } from "./vulns/index.js";
import { analyzeUsage } from "./analyzer/index.js";
import { RISK_FORMULA_VERSION, scoreFindings } from "./risk/index.js";
import { SCHEMA_VERSION } from "./schema/index.js";

export { ScanError } from "./errors/index.js";
export { SCHEMA_VERSION, validateReport } from "./schema/index.js";

async function measure(task) {
  const start = performance.now();
  const value = await task();
  return { value, durationMs: Math.round(performance.now() - start) };
}

/**
 * Scans an npm project and returns the unified report (see docs/contract.md).
 *
 * Throws ScanError when the project cannot be read. OSV and source-analysis
 * problems do not throw: they are reported in `vulnerabilityScan` and `usageScan`.
 *
 * @param {string} projectPath
 * @param {{ osv?: object, includeAbsolutePath?: boolean }} [options]
 */
export async function scan(projectPath, options = {}) {
  const root = resolve(projectPath);
  const scannedAt = new Date().toISOString();

  const parsed = await measure(() => parseLockfile(root));
  const { project, dependencies } = parsed.value;
  const matched = await measure(() => matchVulnerabilities(dependencies, options.osv));
  const { vulnerabilities, scan: vulnerabilityScan } = matched.value;
  const analyzed = await measure(() => analyzeUsage(root, dependencies));
  const { usage, scan: usageScan } = analyzed.value;
  const findings = scoreFindings({ dependencies, vulnerabilities, usage });

  return {
    schemaVersion: SCHEMA_VERSION,
    riskFormulaVersion: RISK_FORMULA_VERSION,
    project: {
      ...project,
      // Reports get shared, so the full local path is opt-in.
      path: options.includeAbsolutePath ? root : basename(root),
      scannedAt,
    },
    dependencies,
    vulnerabilities,
    vulnerabilityScan,
    usage,
    usageScan,
    findings,
    timings: {
      parseMs: parsed.durationMs,
      vulnerabilityMs: matched.durationMs,
      usageMs: analyzed.durationMs,
    },
    summary: {
      dependencyCount: dependencies.length,
      vulnerabilityCount: vulnerabilities.length,
      findingCount: findings.length,
      vulnerabilityScanStatus: vulnerabilityScan.status,
      usageScanStatus: usageScan.status,
    },
  };
}
