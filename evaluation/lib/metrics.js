const round = (value) => (value === null ? null : Math.round(value * 1000) / 1000);
const ratio = (part, whole) => (whole === 0 ? null : part / whole);

/** Compares two lists of unique strings. Precision or recall is null when undefined. */
export function compareSets(expected, actual) {
  const expectedSet = new Set(expected);
  const actualSet = new Set(actual);
  const falsePositives = [...actualSet].filter((item) => !expectedSet.has(item));
  const falseNegatives = [...expectedSet].filter((item) => !actualSet.has(item));
  const truePositives = expectedSet.size - falseNegatives.length;

  const precision = ratio(truePositives, actualSet.size);
  const recall = ratio(truePositives, expectedSet.size);
  const f1 = ratio(2 * truePositives, actualSet.size + expectedSet.size);
  return {
    truePositives,
    falsePositives,
    falseNegatives,
    precision: round(precision),
    recall: round(recall),
    f1: round(f1),
  };
}

export function evaluateGraph(report, npmNodes) {
  const installed = npmNodes.filter(({ location }) => location !== "");
  const root = npmNodes.find(({ location }) => location === "");
  const expectedEdges = installed.flatMap(({ location, to }) => to.map((child) => `${location} > ${child}`));
  const actualEdges = report.dependencies.flatMap(({ id, dependsOn }) => dependsOn.map((child) => `${id} > ${child}`));

  return {
    packages: compareSets(installed.map(({ location }) => location), report.dependencies.map(({ id }) => id)),
    direct: compareSets(root.to, report.dependencies.filter(({ direct }) => direct).map(({ id }) => id)),
    edges: compareSets(expectedEdges, actualEdges),
  };
}

export function evaluateUsage(report, truth) {
  const references = report.usage.flatMap(({ packageName, evidence }) =>
    evidence.map(({ file, line, kind }) => `${file}:${line}:${packageName}:${kind}`)
  );
  const directIds = new Set(report.dependencies.filter(({ direct }) => direct).map(({ id }) => id));
  const used = report.usage
    .filter(({ dependencyId, status }) => status === "used" && directIds.has(dependencyId))
    .map(({ packageName }) => packageName);

  return {
    references: compareSets(truth.references, references),
    runtimeUse: compareSets(truth.runtimeUsed, used),
  };
}

const countBy = (items, getKey) =>
  items.reduce((counts, item) => ({ ...counts, [getKey(item)]: (counts[getKey(item)] ?? 0) + 1 }), {});

/** How the contextual order differs from ordering by source severity alone. */
export function evaluatePrioritization(findings) {
  const pairs = findings.flatMap((a, index) => findings.slice(index + 1).map((b) => [a, b]));
  const severityOrder = ([a, b]) => Math.sign(a.baseScore - b.baseScore);
  const contextOrder = ([a, b]) => Math.sign(a.riskScore - b.riskScore);

  return {
    findings: findings.length,
    severities: countBy(findings, ({ severity }) => severity),
    riskLevels: countBy(findings, ({ riskLevel }) => riskLevel),
    pairs: pairs.length,
    reversedPairs: pairs.filter((pair) => severityOrder(pair) * contextOrder(pair) < 0).length,
    tiesBroken: pairs.filter((pair) => severityOrder(pair) === 0 && contextOrder(pair) !== 0).length,
    distinctScores: new Set(findings.map(({ riskScore }) => riskScore)).size,
    reproducibleScores: findings.filter(
      ({ baseScore, riskScore, rationale }) =>
        rationale.reduce((total, { delta }) => total + delta, baseScore) === riskScore
    ).length,
  };
}
