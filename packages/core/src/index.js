
import { parseLockfile } from "./parser/index.js";
import { matchVulnerabilities } from "./vulns/index.js";
import { analyzeUsage } from "./analyzer/index.js";
import { scoreFindings } from "./risk/index.js";
import { SCHEMA_VERSION } from "./schema/index.js";

export async function scan(projectPath, options = {}) {
  // 1. Parse dependency tree
  const { project, dependencies } = await parseLockfile(projectPath);

  // 2. Detect known vulnerabilities
  const vulnerabilityResult = await matchVulnerabilities(
    dependencies,
    options.osv
  );

  const vulnerabilities = vulnerabilityResult.vulnerabilities;

  // 3. Analyze dependency usage
  const usage = await analyzeUsage(projectPath, dependencies);

  // 4. Calculate contextual risk findings
  const findings = scoreFindings({
    dependencies,
    vulnerabilities,
    usage,
  });

  // 5. Generate unified report
  return {
    schemaVersion: SCHEMA_VERSION,

    project: {
      ...project,
      path: projectPath,
      scannedAt: new Date().toISOString(),
    },

    dependencies,

    vulnerabilities,

    vulnerabilityScan: vulnerabilityResult.scan,

    usage,

    findings,

    summary: {
      dependencyCount: dependencies.length,
      vulnerabilityCount: vulnerabilities.length,
      findingCount: findings.length,
      vulnerabilityScanStatus: vulnerabilityResult.scan.status,
    },
  };
}
