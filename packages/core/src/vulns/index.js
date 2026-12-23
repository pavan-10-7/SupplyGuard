import { scanVulnerabilities } from "../scanner/osv.js";

/**
 * Matches dependencies against OSV. Returns one record per vulnerability and
 * dependency instance, plus metadata describing how complete the lookup was.
 */
export async function matchVulnerabilities(dependencies, options = {}) {
  const { results, ...scan } = await scanVulnerabilities(dependencies, options);

  const vulnerabilities = results.flatMap(({ dependencyId, name, version, vulnerabilities: records }) =>
    (records ?? []).map((record) => ({ ...record, dependencyId, packageName: name, version }))
  );

  return { vulnerabilities, scan };
}
