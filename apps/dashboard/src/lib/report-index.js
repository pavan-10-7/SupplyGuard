const groupBy = (items, getKey) =>
  items.reduce((groups, item) => {
    const key = getKey(item);
    return groups.set(key, [...(groups.get(key) ?? []), item]);
  }, new Map());

/** Lookups from dependency id to its related records. */
export function createReportIndex(report) {
  const dependencies = new Map(report.dependencies.map((item) => [item.id, item]));
  const usage = new Map(report.usage.map((item) => [item.dependencyId, item]));
  const vulnerabilities = groupBy(report.vulnerabilities, (item) => item.dependencyId);
  const findings = groupBy(report.findings, (item) => item.dependencyId);

  return {
    getDependency: (id) => dependencies.get(id),
    getUsage: (id) => usage.get(id),
    getVulnerabilities: (id) => vulnerabilities.get(id) ?? [],
    getFindings: (id) => findings.get(id) ?? [],
  };
}

export const formatPackage = ({ name, version }) => (version ? `${name}@${version}` : name);

export function matchesSearch(query, values) {
  const needle = query.trim().toLowerCase();
  return needle === "" || values.some((value) => String(value ?? "").toLowerCase().includes(needle));
}
