// This module is also used by the dashboard, so it must not import Node APIs.
export const SCHEMA_VERSION = "2.0";

const LIST_FIELDS = {
  dependencies: { strings: ["id", "name"], lists: ["dependsOn", "dependedOnBy", "paths"] },
  vulnerabilities: { strings: ["id", "dependencyId", "severity"], lists: ["aliases", "references"] },
  usage: { strings: ["dependencyId", "status"], lists: ["evidence"] },
  findings: { strings: ["findingId", "dependencyId", "riskLevel", "severity"], lists: ["rationale"] },
};
const SCAN_FIELDS = { vulnerabilityScan: "errors", usageScan: "warnings" };

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

function checkItems(report, name) {
  if (!Array.isArray(report[name])) return [`${name} must be a list`];

  const { strings, lists } = LIST_FIELDS[name];
  const isValid = (item) =>
    isObject(item) &&
    strings.every((field) => typeof item[field] === "string") &&
    lists.every((field) => Array.isArray(item[field]));
  const index = report[name].findIndex((item) => !isValid(item));
  return index === -1 ? [] : [`${name}[${index}] is missing required fields`];
}

function checkScan(report, name) {
  const scan = report[name];
  const isValid =
    isObject(scan) && typeof scan.status === "string" && Array.isArray(scan[SCAN_FIELDS[name]]);
  return isValid ? [] : [`${name} is missing or invalid`];
}

function checkConsistency(report) {
  const { summary, dependencies, vulnerabilities, findings, vulnerabilityScan } = report;
  const ids = new Set(dependencies.map(({ id }) => id));
  const hasUnknownDependency = [...vulnerabilities, ...report.usage, ...findings].some(
    ({ dependencyId }) => !ids.has(dependencyId)
  );

  const checks = [
    [summary.dependencyCount === dependencies.length, "summary.dependencyCount does not match dependencies"],
    [summary.vulnerabilityCount === vulnerabilities.length, "summary.vulnerabilityCount does not match vulnerabilities"],
    [summary.findingCount === findings.length, "summary.findingCount does not match findings"],
    [vulnerabilityScan.vulnerabilityCount === vulnerabilities.length, "vulnerabilityScan.vulnerabilityCount does not match vulnerabilities"],
    [ids.size === dependencies.length, "dependency ids are not unique"],
    [!hasUnknownDependency, "a record refers to an unknown dependency"],
    [findings.every(({ riskScore }) => Number.isFinite(riskScore)), "a finding has no numeric riskScore"],
  ];
  return checks.filter(([isConsistent]) => !isConsistent).map(([, message]) => message);
}

/** Returns a list of problems. An empty list means the report is usable. */
export function validateReport(report) {
  if (!isObject(report)) return ["report must be a JSON object"];
  if (report.schemaVersion !== SCHEMA_VERSION) {
    return [`schemaVersion must be ${SCHEMA_VERSION} (found ${report.schemaVersion ?? "none"})`];
  }

  const shapeProblems = [
    ...(isObject(report.project) ? [] : ["project is missing"]),
    ...(isObject(report.summary) ? [] : ["summary is missing"]),
    ...Object.keys(SCAN_FIELDS).flatMap((name) => checkScan(report, name)),
    ...Object.keys(LIST_FIELDS).flatMap((name) => checkItems(report, name)),
  ];
  return shapeProblems.length > 0 ? shapeProblems : checkConsistency(report);
}
