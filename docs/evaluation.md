# Evaluation

Run `npm run evaluate` (needs network access). It scans each fixture three times and writes
[RESULTS.md](../evaluation/results/RESULTS.md) and `results.json`. Commit code changes first, so the
recorded commit hash matches the code that was measured.

| What | Compared with |
| --- | --- |
| Packages, direct dependencies and edges | `npm query`, npm's own resolver |
| Static references and package use | `evaluation/ground-truth.json`, labelled by hand |
| Contextual order | Order by source severity alone |
| Reproducibility | Findings from repeated runs, and scores recalculated from the rationale |

## Fixtures

| Project | Purpose |
| --- | --- |
| `basic-app` | Direct and transitive packages, no source files |
| `vulnerable-app` | Pinned versions with known advisories |
| `clean-app` | No known advisories when created |
| `usage-app` | Every supported pattern, plus uses the analyzer cannot see |
| `scoped-app` | `@scope/name` packages |
| `multi-version-app` | Several installed copies of one package |
| `malformed-lockfile` | Controlled failure, covered by tests |

## Choosing the final risk formula

`npm run evaluate:formula` scores the same findings with several rule sets and writes
[`FORMULAS.md`](../evaluation/results/FORMULAS.md). On the fixtures, OSV rates 2 of 57 findings critical:

| Formula | Labelled critical | Pairs ordered against severity | Pairs ordered differently from current |
| --- | --- | --- | --- |
| Current | 20 (35%) | 5 | 0 |
| A: lower base scores | 1 (2%) | 5 | 12 |
| B: lower base, stronger context | 1 (2%) | 35 | 35 |
| C: severity only | 2 (4%) | 0 | 45 |

**Recommendation: A.** The current formula puts a third of the findings in the top level, because a high
severity finding in a direct, referenced package reaches 95. A keeps the same context points and most
of the current order, but uses the top level sparingly. B reorders many more findings against their severity, which
is hard to justify without evidence about real-world risk.

This is a choice about usefulness, not a measurement of accuracy. The team decides. To adopt a formula,
change the values and version in `packages/core/src/risk/index.js`, update `methodology.md` and rerun both
evaluations. Do this before collecting final results, not after seeing them.

## Before using these results in the paper

- [ ] Review and freeze the risk formula, then rerun.
- [ ] Have someone other than the analyzer's author check the ground truth.
- [ ] Manually check a sample of findings against their pages on osv.dev and record who checked them.
- [ ] Add larger real projects. These fixtures are small and written to exercise known patterns, so
      perfect scores on them do not show accuracy on real code.
