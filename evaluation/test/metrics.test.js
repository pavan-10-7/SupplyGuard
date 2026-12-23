import test from "node:test";
import assert from "node:assert/strict";
import { compareSets, evaluatePrioritization } from "../lib/metrics.js";

test("compareSets computes precision, recall and F1", () => {
  assert.deepEqual(compareSets(["a", "b", "c"], ["a", "b", "x"]), {
    truePositives: 2,
    falsePositives: ["x"],
    falseNegatives: ["c"],
    precision: 0.667,
    recall: 0.667,
    f1: 0.667,
  });
});

test("compareSets leaves undefined ratios as null", () => {
  const result = compareSets([], []);

  assert.deepEqual([result.precision, result.recall, result.f1], [null, null, null]);
});

test("evaluatePrioritization counts reversed pairs and broken ties", () => {
  const finding = (baseScore, riskScore) => ({
    baseScore, riskScore, severity: "x", riskLevel: "y", rationale: [{ delta: riskScore - baseScore }],
  });

  const result = evaluatePrioritization([finding(75, 65), finding(50, 70), finding(50, 45)]);

  assert.equal(result.pairs, 3);
  assert.equal(result.reversedPairs, 1);
  assert.equal(result.tiesBroken, 1);
  assert.equal(result.reproducibleScores, 3);
});
