const MAX_FINDINGS = 10;
const MAX_PROBLEMS = 5;

// Report text comes from OSV and lockfiles; control characters could alter the terminal.
const clean = (value) => String(value ?? "").replace(/[\u0000-\u001f\u007f-\u009f]/g, " ");

function formatVulnerabilityScan({ vulnerabilityScan: scan, summary }) {
  const checked = `${scan.scannedCount} of ${scan.queryCount} package versions checked`;
  if (scan.status === "failed") return [`Vulnerabilities:  NOT CHECKED - the OSV lookup failed (${checked})`];

  const counts = `${summary.vulnerabilityCount} (${scan.uniqueVulnerabilityCount} unique advisories)`;
  if (scan.status === "partial") return [`Vulnerabilities:  at least ${counts}`, `WARNING: partial OSV coverage, ${checked}`];
  return [`Vulnerabilities:  ${counts}`];
}

function formatUsageScan({ usageScan: scan }) {
  if (scan.status === "no-source") return ["Source usage:     unknown, no supported source files found"];
  const skipped = scan.filesSkipped > 0 ? `, ${scan.filesSkipped} skipped` : "";
  return [`Source usage:     ${scan.status}, ${scan.filesAnalyzed} files analyzed${skipped}`];
}

function formatProblems({ vulnerabilityScan, usageScan }) {
  const problems = [
    ...vulnerabilityScan.errors.map(({ message, vulnerabilityId, dependencyId }) =>
      ["OSV", vulnerabilityId ?? dependencyId, message].filter(Boolean).join(": ")
    ),
    ...usageScan.warnings.map(({ file, message }) => `${file}: ${message}`),
  ];
  if (problems.length === 0) return [];

  const hidden = problems.length - MAX_PROBLEMS;
  return [
    "",
    "Problems:",
    ...problems.slice(0, MAX_PROBLEMS).map((problem) => `  ${clean(problem)}`),
    ...(hidden > 0 ? [`  ...and ${hidden} more in the JSON report`] : []),
  ];
}

function formatFindings({ findings }) {
  if (findings.length === 0) return [];

  const shown = findings.slice(0, MAX_FINDINGS).map((finding) =>
    clean(
      `  ${String(finding.riskScore).padStart(3)}  ${finding.riskLevel.padEnd(8)}  ` +
        `${finding.packageName}@${finding.installedVersion}  ${finding.vulnerabilityId}  ` +
        `(source severity: ${finding.severity}, usage: ${finding.evidence.usageStatus})`
    )
  );
  const hidden = findings.length - MAX_FINDINGS;
  return [
    "",
    "Top findings (heuristic priority score 0-100, not a probability):",
    ...shown,
    ...(hidden > 0 ? [`  ...and ${hidden} more in the JSON report`] : []),
  ];
}

export function formatSummary(report) {
  const { project, summary, dependencies } = report;
  const directCount = dependencies.filter(({ direct }) => direct).length;

  return [
    clean(`${project.name ?? "(unnamed project)"} ${project.version ?? ""}`).trim(),
    `Dependencies:     ${summary.dependencyCount} (${directCount} direct)`,
    ...formatVulnerabilityScan(report),
    ...formatUsageScan(report),
    ...formatFindings(report),
    ...formatProblems(report),
  ].join("\n");
}
