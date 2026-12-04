import { parseLockfile } from "./parser/index.js";
import { matchVulnerabilities } from "./vulns/index.js";
import { analyzeUsage } from "./analyzer/index.js";
import { scoreFindings } from "./risk/index.js";
import { SCHEMA_VERSION } from "./schema/index.js";

export async function scan(projectPath) {
  const { project, dependencies } = await parseLockfile(projectPath); // Member 1
  const vulnerabilities = await matchVulnerabilities(dependencies);   // Member 2
  const usage = await analyzeUsage(projectPath, dependencies);        // Member 3
  const findings = scoreFindings({ dependencies, vulnerabilities, usage }); // Member 3

  return {
    schemaVersion: SCHEMA_VERSION,
    project: { ...project, path: projectPath, scannedAt: new Date().toISOString() },
    dependencies,
    vulnerabilities,
    usage,
    findings,
    summary: {
      dependencyCount: dependencies.length,
      vulnerabilityCount: vulnerabilities.length,
      findingCount: findings.length,
    },
  };
}