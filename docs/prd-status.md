# PRD status

Where each PRD requirement is implemented and how it is checked.

| Requirement | Status | Where | Checked by |
| --- | --- | --- | --- |
| FR-01 Project input and validation | Done | `core/src/parser` | Core and CLI tests |
| FR-02 Lockfile parser (v2, v3) | Done | `core/src/parser` | Core tests, evaluation |
| FR-03 OSV detection | Done | `core/src/scanner`, `core/src/vulns` | Core tests with mocked OSV, evaluation with live OSV |
| FR-04 Usage analysis | Done | `core/src/analyzer` | Core tests, evaluation against labels |
| FR-05 Contextual risk engine | Done, formula provisional | `core/src/risk` | Core tests, `npm run evaluate:formula` |
| FR-06 Unified report | Done | `core/src/index.js`, `core/src/schema` | Core tests, [contract](contract.md) |
| FR-07 CLI | Done | `packages/cli` | CLI tests |
| FR-08 Dashboard | Done | `apps/dashboard` | Component, browser and accessibility tests |
| FR-09 Scan history | Done | `apps/server` | Server and browser tests |
| Non-functional requirements | Done | [Methodology](methodology.md) | Tests; scan duration is recorded by the evaluation |

Scan history is stored as JSON files, one per scan, so no database is needed.

## Decisions for the team

These need a person's judgment and are deliberately not marked as done.

1. **Freeze the risk formula.** See the [recommendation](evaluation.md#choosing-the-final-risk-formula).
2. **Review the ground-truth labels.** Someone who did not write the analyzer should check
   `evaluation/ground-truth.json`.
3. **Check a sample of findings by hand on osv.dev** and record the date.
4. **Write the paper**, using results produced after steps 1 to 3.
5. **Release:** choose the default branch, merge, and tag the commit used for the paper.
