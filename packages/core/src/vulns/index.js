
import { scanVulnerabilities } from "../scanner/osv.js";

/**
 * Match dependencies against the OSV vulnerability database.
 *
 * Returns normalized vulnerability records and scan metadata.
 */
export async function matchVulnerabilities(dependencies, options = {}) {
  const report = await scanVulnerabilities(dependencies, options);

  const vulnerabilities = [];

  for (const dependency of report.results) {
    for (const vulnerability of dependency.vulnerabilities ?? []) {
      vulnerabilities.push({
        id: vulnerability.id,
        dependencyId: dependency.dependencyId,
        packageName: dependency.name,
        version: dependency.version,
        summary: vulnerability.summary,
        details: vulnerability.details,
        aliases: vulnerability.aliases,
        severity: vulnerability.severity,
        cvss: vulnerability.cvss,
        published: vulnerability.published,
        modified: vulnerability.modified,
        references: vulnerability.references,
        affected: vulnerability.affected,
      });
    }
  }

  return {
    vulnerabilities,
    scan: {
      status: report.status,
      scannedCount: report.scannedCount,
      vulnerabilityCount: report.vulnerabilityCount,
      errors: report.errors,
    },
  };
}
