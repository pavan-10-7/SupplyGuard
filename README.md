# SupplyGuard

SupplyGuard scans an npm project, finds known vulnerabilities in its installed packages, and ranks them
using how each package is installed and referenced in your source code. It runs locally and explains
every score.

It is a decision-support tool. It does not prove that a vulnerability is exploitable, and it does not
change your dependencies.

## Setup

The scanner requires Node.js 20 or later. The dashboard requires Node.js 22.12 or later (22, 24 or 26+).

```bash
npm ci
```

## Scan a project

The project needs a `package.json` and a `package-lock.json` (version 2 or 3).

```bash
npm run scan -- fixtures/usage-app                     # readable summary
npm run scan -- fixtures/usage-app --out report.json   # also save the full report
npm run scan -- --help
```

## View a report

```bash
npm run dashboard   # then open the printed address and choose a report file
```

To load a report automatically, save it as `apps/dashboard/public/report.json` (ignored by Git).
Reports are read in your browser and are not uploaded.

## Test and evaluate

```bash
npm test
npm run build      # production build of the dashboard
npm run evaluate   # queries the live OSV service
```

## Documentation

- [Report contract](docs/contract.md)
- [Methodology, risk formula and limits](docs/methodology.md)
- [Evaluation](docs/evaluation.md)

## Layout

| Path | Contents |
| --- | --- |
| `packages/core` | Lockfile parser, OSV scanner, usage analyzer, risk engine, report |
| `packages/cli` | Command-line interface |
| `apps/dashboard` | React dashboard for report files |
| `fixtures` | Projects used by tests and the evaluation |
| `evaluation` | Ground truth, runner and results |
