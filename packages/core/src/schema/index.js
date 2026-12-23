// This module is also used by the dashboard, so it must not import Node APIs.
import { isObject, isOptionalText, isText } from "../values.js";

export const SCHEMA_VERSION = "2.0";

const isCount = (value) => Number.isInteger(value) && value >= 0;
const isFlag = (value) => typeof value === "boolean";
const listOf = (check) => (value) => Array.isArray(value) && value.every(check);
const shape = (fields) => (value) =>
  isObject(value) && Object.entries(fields).every(([name, check]) => check(value[name]));

const REPORT_SHAPE = {
  project: shape({ name: isOptionalText, version: isOptionalText, scannedAt: isText }),
  summary: shape({ dependencyCount: isCount, vulnerabilityCount: isCount, findingCount: isCount }),
  vulnerabilityScan: shape({
    status: isText,
    queryCount: isCount,
    scannedCount: isCount,
    vulnerabilityCount: isCount,
    uniqueVulnerabilityCount: isCount,
    errors: listOf(
      shape({
        message: isText,
        vulnerabilityId: isOptionalText,
        dependencyId: isOptionalText,
        packages: (value) => value === undefined || listOf(isText)(value),
      })
    ),
  }),
  usageScan: shape({
    status: isText,
    filesAnalyzed: isCount,
    filesSkipped: isCount,
    warnings: listOf(shape({ file: isText, message: isText })),
  }),
};

const ITEM_SHAPES = {
  dependencies: shape({
    id: isText,
    name: isText,
    version: isOptionalText,
    direct: isFlag,
    local: isFlag,
    reachable: isFlag,
    depth: (value) => value === null || isCount(value),
    dependsOn: listOf(isText),
    dependedOnBy: listOf(isText),
    paths: listOf(listOf(isText)),
  }),
  vulnerabilities: shape({
    id: isText,
    dependencyId: isText,
    packageName: isText,
    version: isOptionalText,
    severity: isText,
    summary: isOptionalText,
    details: isOptionalText,
    fixedVersions: (value) => value === undefined || listOf(isText)(value),
    aliases: listOf(isText),
    references: listOf(shape({ url: isText })),
  }),
  usage: shape({
    dependencyId: isText,
    status: isText,
    usageCount: isCount,
    evidence: listOf(shape({ file: isText, line: isCount, kind: isText })),
  }),
  findings: shape({
    findingId: isText,
    vulnerabilityId: isText,
    dependencyId: isText,
    packageName: isText,
    installedVersion: isOptionalText,
    title: isText,
    severity: isText,
    baseScore: Number.isFinite,
    riskScore: Number.isFinite,
    riskLevel: isText,
    rationale: listOf(shape({ factor: isText, delta: Number.isFinite, reason: isText })),
  }),
};

function checkItems(report, name) {
  if (!Array.isArray(report[name])) return [`${name} must be a list`];
  const index = report[name].findIndex((item) => !ITEM_SHAPES[name](item));
  return index === -1 ? [] : [`${name}[${index}] has missing or invalid fields`];
}

function checkConsistency({ summary, dependencies, vulnerabilities, usage, findings, vulnerabilityScan }) {
  const ids = new Set(dependencies.map(({ id }) => id));
  const referencedIds = [
    ...[vulnerabilities, usage, findings].map((items) => items.map(({ dependencyId }) => dependencyId)),
    ...dependencies.flatMap(({ dependsOn, dependedOnBy, paths }) => [dependsOn, dependedOnBy, ...paths]),
  ];

  const checks = [
    [summary.dependencyCount === dependencies.length, "summary.dependencyCount does not match dependencies"],
    [summary.vulnerabilityCount === vulnerabilities.length, "summary.vulnerabilityCount does not match vulnerabilities"],
    [summary.findingCount === findings.length, "summary.findingCount does not match findings"],
    [vulnerabilityScan.vulnerabilityCount === vulnerabilities.length, "vulnerabilityScan.vulnerabilityCount does not match vulnerabilities"],
    [ids.size === dependencies.length, "dependency ids are not unique"],
    [referencedIds.every((list) => list.every((id) => ids.has(id))), "a record refers to an unknown dependency"],
  ];
  return checks.filter(([isConsistent]) => !isConsistent).map(([, message]) => message);
}

/** Returns a list of problems. An empty list means the report is safe to display. */
export function validateReport(report) {
  if (!isObject(report)) return ["report must be a JSON object"];
  if (report.schemaVersion !== SCHEMA_VERSION) {
    const found = isText(report.schemaVersion) ? report.schemaVersion : "none";
    return [`schemaVersion must be ${SCHEMA_VERSION} (found ${found})`];
  }

  const shapeProblems = [
    ...Object.entries(REPORT_SHAPE)
      .filter(([name, check]) => !check(report[name]))
      .map(([name]) => `${name} is missing or invalid`),
    ...(isText(report.riskFormulaVersion) ? [] : ["riskFormulaVersion is missing"]),
    ...Object.keys(ITEM_SHAPES).flatMap((name) => checkItems(report, name)),
  ];
  return shapeProblems.length > 0 ? shapeProblems : checkConsistency(report);
}
