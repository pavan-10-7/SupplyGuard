import { RISK_FORMULA } from "@supplyguard/core/risk";

const withRules = (version, baseScores, deltas) => ({ ...RISK_FORMULA, version, baseScores, deltas });
const bases = (CRITICAL, HIGH, MEDIUM, LOW, UNKNOWN) => ({ CRITICAL, HIGH, MODERATE: MEDIUM, MEDIUM, LOW, UNKNOWN });

/** Candidate rule sets to compare with the current one. */
export const FORMULAS = [
  {
    name: "A: lower base scores",
    formula: withRules("candidate-a", bases(75, 60, 40, 20, 30), RISK_FORMULA.deltas),
  },
  {
    name: "B: lower base, stronger context",
    formula: withRules("candidate-b", bases(70, 55, 40, 20, 30), { direct: 10, transitive: -10, used: 15, unusedDirect: -15, frequentReferences: 5 }),
  },
  {
    name: "C: severity only",
    formula: withRules("candidate-c", RISK_FORMULA.baseScores, { direct: 0, transitive: 0, used: 0, unusedDirect: 0, frequentReferences: 0 }),
  },
];
