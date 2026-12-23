import { formatPackage } from "./format.js";

function groupBy(items, getKey) {
  const groups = new Map();
  for (const item of items) groups.set(getKey(item), [...(groups.get(getKey(item)) ?? []), item]);
  return groups;
}

/** Tells whether OSV was asked about a dependency: "checked", "unchecked" or "local". */
function createCheckLookup({ vulnerabilityScan }) {
  const hasFailed = vulnerabilityScan.status === "failed";
  const uncheckedPackages = new Set(vulnerabilityScan.errors.flatMap(({ packages }) => packages ?? []));
  const uncheckedIds = new Set(vulnerabilityScan.errors.flatMap(({ dependencyId }) => dependencyId ?? []));

  return (dependency) => {
    if (dependency.local) return "local";
    const isUnchecked =
      hasFailed || uncheckedIds.has(dependency.id) || uncheckedPackages.has(formatPackage(dependency));
    return isUnchecked ? "unchecked" : "checked";
  };
}

/** Lookups from dependency id to its related records. */
export function createReportIndex(report) {
  const dependencies = new Map(report.dependencies.map((item) => [item.id, item]));
  const usage = new Map(report.usage.map((item) => [item.dependencyId, item]));
  const vulnerabilities = groupBy(report.vulnerabilities, (item) => item.dependencyId);
  const findings = groupBy(report.findings, (item) => item.dependencyId);

  return {
    getCheckState: createCheckLookup(report),
    getDependency: (id) => dependencies.get(id),
    getUsage: (id) => usage.get(id),
    getVulnerabilities: (id) => vulnerabilities.get(id) ?? [],
    getVulnerability: ({ vulnerabilityId, dependencyId }) =>
      vulnerabilities.get(dependencyId)?.find(({ id }) => id === vulnerabilityId),
    getFindings: (id) => findings.get(id) ?? [],
  };
}

/** Packages with findings, ordered by their most urgent finding, then by how many they have. */
export function rankPackages(report, index) {
  return report.dependencies
    .map((dependency) => ({ dependency, findings: index.getFindings(dependency.id) }))
    .filter(({ findings }) => findings.length > 0)
    .map((item) => ({ ...item, topScore: Math.max(...item.findings.map(({ riskScore }) => riskScore)) }))
    .sort((a, b) => b.topScore - a.topScore || b.findings.length - a.findings.length);
}

export function matchesSearch(query, values) {
  const needle = query.trim().toLowerCase();
  return needle === "" || values.some((value) => String(value ?? "").toLowerCase().includes(needle));
}
