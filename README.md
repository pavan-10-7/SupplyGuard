# SupplyGuard

SupplyGuard scans an npm project, finds known vulnerabilities in its installed packages, and ranks them
using how each package is installed and referenced in your source code. It runs locally and explains
every score.

It is a decision-support tool. It does not prove that a vulnerability is exploitable, and it does not
change your dependencies.

## Setup

Requires Node.js 20 or later.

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

## Test and evaluate

```bash
npm test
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
| `fixtures` | Projects used by tests and the evaluation |
| `evaluation` | Ground truth, runner and results |
