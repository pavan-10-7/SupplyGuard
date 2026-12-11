
const SEVERITY_SCORES = {
  CRITICAL: 90,
  HIGH: 75,
  MODERATE: 50,
  MEDIUM: 50,
  LOW: 25,
  UNKNOWN: 35,
};

function getBaseScore(vulnerability) {
  const severity = String(vulnerability.severity ?? "UNKNOWN").toUpperCase();

  return SEVERITY_SCORES[severity] ?? SEVERITY_SCORES.UNKNOWN;
}

function clamp(value, min = 0, max = 100) {
  return Math.max(min, Math.min(max, value));
}

function getRiskLevel(score) {
  if (score >= 85) return "CRITICAL";
  if (score >= 65) return "HIGH";
  if (score >= 40) return "MEDIUM";
  return "LOW";
}

function getDependencyUsage(dependencyId, usage) {
  if (!Array.isArray(usage)) return null;

  return usage.find(
    (item) => item.dependencyId === dependencyId
  ) ?? null;
}

function calculateContextualRisk(vulnerability, dependency, usage) {
  let score = getBaseScore(vulnerability);

  const reasons = [];

  if (dependency.isDirect || dependency.direct) {
    score += 10;
    reasons.push("Direct dependency increases exposure");
  } else {
    score -= 5;
    reasons.push("Transitive dependency");
  }

  if (usage?.status === "used" || (usage?.usageCount ?? 0) > 0) {
    score += 10;
    reasons.push("Dependency is actively used in source code");
  } else if (usage?.status === "unused") {
    score -= 10;
    reasons.push("Direct dependency has no detected source usage");
  } else {
    reasons.push("Source usage could not be established");
  }

  if (usage?.usageCount > 5) {
    score += 5;
    reasons.push("Dependency has frequent source references");
  }

  score = clamp(score);

  return {
    score,
    level: getRiskLevel(score),
    reasons,
  };
}

export function scoreFindings({
  dependencies = [],
  vulnerabilities = [],
  usage = [],
}) {
  const dependencyMap = new Map(
    dependencies.map((dependency) => [
      dependency.id,
      dependency,
    ])
  );

  const findings = [];

  for (const vulnerability of vulnerabilities) {
    const dependency = dependencyMap.get(
      vulnerability.dependencyId
    );

    if (!dependency) continue;

    const dependencyUsage = getDependencyUsage(
      dependency.id,
      usage
    );

    const risk = calculateContextualRisk(
      vulnerability,
      dependency,
      dependencyUsage
    );

    findings.push({
      findingId: `${vulnerability.id}:${dependency.id}`,
      vulnerabilityId: vulnerability.id,
      dependencyId: dependency.id,

      packageName: dependency.name,
      installedVersion: dependency.version,

      title:
        vulnerability.summary ||
        `Vulnerability detected in ${dependency.name}`,

      severity: vulnerability.severity ?? "UNKNOWN",

      riskScore: risk.score,
      riskLevel: risk.level,

      rationale: risk.reasons,

      evidence: {
        directDependency: Boolean(
          dependency.isDirect || dependency.direct
        ),
        usageStatus: dependencyUsage?.status ?? "unknown",
        usageCount: dependencyUsage?.usageCount ?? 0,
        aliases: vulnerability.aliases ?? [],
        references: vulnerability.references ?? [],
      },
    });
  }

  return findings.sort(
    (a, b) => b.riskScore - a.riskScore
  );
}
