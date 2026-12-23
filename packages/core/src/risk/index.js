// Provisional engineering heuristics (PRD FR-05), not CVSS scores or
// probabilities of exploitation. Rules are documented in docs/methodology.md.
export const RISK_FORMULA_VERSION = "0.1-provisional";

const BASE_SCORES = {
  CRITICAL: 90,
  HIGH: 75,
  MODERATE: 50,
  MEDIUM: 50,
  LOW: 25,
  UNKNOWN: 35,
};

const RISK_BANDS = [
  { min: 85, level: "CRITICAL" },
  { min: 65, level: "HIGH" },
  { min: 40, level: "MEDIUM" },
  { min: 0, level: "LOW" },
];

const DELTAS = {
  direct: 10,
  transitive: -5,
  used: 10,
  unusedDirect: -10,
  frequentReferences: 5,
};

const FREQUENT_REFERENCE_THRESHOLD = 5;
const MIN_SCORE = 0;
const MAX_SCORE = 100;

/** The rules as data, so interfaces can explain them without repeating the numbers. */
export const RISK_FORMULA = {
  version: RISK_FORMULA_VERSION,
  baseScores: BASE_SCORES,
  deltas: DELTAS,
  frequentReferenceThreshold: FREQUENT_REFERENCE_THRESHOLD,
  bands: RISK_BANDS,
};

function getBaseScore(severity, { baseScores }) {
  return baseScores[String(severity).toUpperCase()] ?? baseScores.UNKNOWN;
}

function getRiskLevel(score, { bands }) {
  return bands.find(({ min }) => score >= min).level;
}

function isDirect(dependency) {
  return Boolean(dependency.isDirect || dependency.direct);
}

function getDirectnessFactor(direct, { deltas }) {
  return direct
    ? { factor: "direct", delta: deltas.direct, reason: "Direct dependency" }
    : { factor: "transitive", delta: deltas.transitive, reason: "Transitive dependency" };
}

function getUsageFactors(direct, usage, { deltas, frequentReferenceThreshold }) {
  const usageCount = usage?.usageCount ?? 0;

  if (usage?.status === "used" || usageCount > 0) {
    const used = {
      factor: "used",
      delta: deltas.used,
      reason: "Static source reference detected",
    };
    if (usageCount <= frequentReferenceThreshold) return [used];

    return [
      used,
      {
        factor: "frequent-references",
        delta: deltas.frequentReferences,
        reason: `More than ${frequentReferenceThreshold} static source references detected`,
      },
    ];
  }

  if (direct && usage?.status === "unused") {
    return [
      {
        factor: "unused",
        delta: deltas.unusedDirect,
        reason: "Direct dependency with no detected source reference (not proof of non-use)",
      },
    ];
  }

  return [
    {
      factor: "usage-unknown",
      delta: 0,
      reason: "Source usage could not be established",
    },
  ];
}

function calculateContextualRisk(vulnerability, dependency, usage, formula) {
  const direct = isDirect(dependency);
  const baseScore = getBaseScore(vulnerability.severity, formula);
  const factors = [getDirectnessFactor(direct, formula), ...getUsageFactors(direct, usage, formula)];

  const unclamped = factors.reduce((total, { delta }) => total + delta, baseScore);
  const score = Math.max(MIN_SCORE, Math.min(MAX_SCORE, unclamped));

  const rationale =
    score === unclamped
      ? factors
      : [
          ...factors,
          {
            factor: "clamp",
            delta: score - unclamped,
            reason: `Score limited to ${MIN_SCORE}-${MAX_SCORE}`,
          },
        ];

  return { baseScore, score, level: getRiskLevel(score, formula), rationale };
}

function createFinding(vulnerability, dependency, usage, formula) {
  const risk = calculateContextualRisk(vulnerability, dependency, usage, formula);

  return {
    findingId: `${vulnerability.id}:${dependency.id}`,
    vulnerabilityId: vulnerability.id,
    dependencyId: dependency.id,
    packageName: dependency.name,
    installedVersion: dependency.version,
    title: vulnerability.summary || `Vulnerability detected in ${dependency.name}`,
    severity: vulnerability.severity ?? "UNKNOWN",
    baseScore: risk.baseScore,
    riskScore: risk.score,
    riskLevel: risk.level,
    rationale: risk.rationale,
    evidence: {
      directDependency: isDirect(dependency),
      usageStatus: usage?.status ?? "unknown",
      usageCount: usage?.usageCount ?? 0,
      aliases: vulnerability.aliases ?? [],
      references: vulnerability.references ?? [],
    },
  };
}

/** Scores and orders findings. `formula` is replaceable so the evaluation can compare rule sets. */
export function scoreFindings({ dependencies = [], vulnerabilities = [], usage = [] }, formula = RISK_FORMULA) {
  const dependencyById = new Map(dependencies.map((item) => [item.id, item]));
  const usageByDependencyId = new Map((usage ?? []).map((item) => [item.dependencyId, item]));

  const findings = vulnerabilities
    .filter(({ dependencyId }) => dependencyById.has(dependencyId))
    .map((vulnerability) =>
      createFinding(
        vulnerability,
        dependencyById.get(vulnerability.dependencyId),
        usageByDependencyId.get(vulnerability.dependencyId),
        formula
      )
    );

  // The first record wins when OSV data repeats a vulnerability for a dependency.
  const seenIds = new Set();
  const uniqueFindings = findings.filter(({ findingId }) => {
    if (seenIds.has(findingId)) return false;
    seenIds.add(findingId);
    return true;
  });

  return uniqueFindings.sort((a, b) => b.riskScore - a.riskScore);
}
