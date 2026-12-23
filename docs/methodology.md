# Methodology and limits

## Pipeline

1. **Parse** `package-lock.json` (version 2 or 3) into a graph of installed packages.
2. **Look up** each unique name and version in [OSV](https://osv.dev). The batch endpoint returns only
   advisory ids, so each advisory is then fetched for its summary and severity.
3. **Analyze** the project's own source with Babel for references to those packages.
4. **Score** each finding with the rules below.

Source code stays on your machine. OSV receives only package names, versions and the ecosystem (`npm`).

## Severity

The advisory database's label is used when present. Otherwise the label is calculated from a CVSS v3
vector. Otherwise it is `UNKNOWN`, which is never treated as low. CVSS v4 vectors are kept in the
report but not converted.

## Risk formula (version 0.1-provisional)

| Factor | Points |
| --- | --- |
| Base: CRITICAL / HIGH / MODERATE or MEDIUM / LOW / UNKNOWN | 90 / 75 / 50 / 25 / 35 |
| Direct dependency | +10 |
| Transitive dependency | -5 |
| Static reference found | +10 |
| More than 5 static references | +5 |
| Direct dependency with no static reference | -10 |
| Usage unknown or not detected | 0 |

The total is limited to 0-100. Levels: CRITICAL 85+, HIGH 65-84, MEDIUM 40-64, LOW 0-39.

These are engineering heuristics for ordering work. A score is not a CVSS score, a probability, or a
measure of exploitability. The team still has to review and freeze the formula before the final
evaluation. Any change needs a new `RISK_FORMULA_VERSION` and a rerun of the evaluation.

## Limits

- Static references do not show that vulnerable code runs, and a missing reference does not show that a
  package is unused. Computed `require()` calls, plugins, npm scripts, configuration files and
  generated code are not seen.
- Files in `node_modules`, `.git`, `dist`, `build`, `coverage` and `.next` are skipped, as are symbolic links.
- Source files over 1 MB are skipped with a warning.
- `import type` counts as a reference even though it disappears at runtime.
- Names that match a Node.js built-in, such as `events`, are treated as the built-in.
- Local packages (`file:` and links) are listed but not looked up. Private registry and Git packages are
  looked up by name and version, so their names are sent to OSV, which may have no data for them.
- OSV only lists known advisories. No results does not mean no vulnerabilities.
