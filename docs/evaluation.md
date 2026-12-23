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

## Before using these results in the paper

- [ ] Review and freeze the risk formula, then rerun.
- [ ] Have someone other than the analyzer's author check the ground truth.
- [ ] Manually check a sample of findings against their pages on osv.dev and record who checked them.
- [ ] Add larger real projects. These fixtures are small and written to exercise known patterns, so
      perfect scores on them do not show accuracy on real code.
