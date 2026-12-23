# SupplyGuard

SupplyGuard scans an npm project, finds known vulnerabilities in its installed packages, and ranks them
using how each package is installed and referenced in your source code. It runs locally and explains
every score.

It is a decision-support tool. It does not prove that a vulnerability is exploitable, and it does not
change your dependencies.

## What has been built

- **Dependency inventory:** reads `package-lock.json` (version 2 or 3), including scoped packages, workspaces
  and several versions of one package, and shows how each package got into the project.
- **Vulnerability lookup:** checks exact installed versions against OSV. A lookup that fails or only partly
  finishes is labelled that way and never shown as clean.
- **Usage analysis:** finds imports and `require` calls in JavaScript and TypeScript, with file and line.
- **Risk score:** ranks findings from 0 to 100 using fixed rules, and lists the points behind every score.
- **App:** scan a folder in the browser, then explore the overview, findings, vulnerabilities, dependencies,
  graph and scan history. It has light and dark themes and works on small screens.
- **Command line:** prints a readable summary and can save the full JSON report.
- **Evaluation:** test projects, usage labels, recorded results and a comparison of risk formulas.
- **Automated checks:** unit, integration, browser and accessibility tests, run on GitHub Actions. The unit and
  integration tests run on Linux, Windows and macOS.

Still open: the risk formula is provisional, and the usage labels need an independent review. See
[PRD status](docs/prd-status.md) for each requirement and the remaining decisions.

## Get started

You need Node.js 22.12 or later (22, 24 or 26+).

```bash
npm ci
npm start
```

Open http://localhost:4600, choose **New scan** and pick a folder that has a `package.json` and a
`package-lock.json` (version 2 or 3). To try it without your own project, scan `fixtures/usage-app`.

- Scans are saved in `~/.supplyguard/scans` and can be deleted from the History tab. Set
  `SUPPLYGUARD_DATA_DIR` to use another folder, and `PORT` to use another port.
- The server only accepts connections from your own computer.
- Your source code is never uploaded. Only package names and versions are sent to [OSV](https://osv.dev).

## Command line

The command line needs Node.js 20 or later and does not save history.

```bash
npm run scan -- fixtures/usage-app                     # readable summary
npm run scan -- fixtures/usage-app --out report.json   # also save the full report
npm run scan -- --help
```

A saved report can be opened in the app with **Open report file**. See
[`docs/sample-report.json`](docs/sample-report.json) for an example.

## Development

```bash
npm run server      # API on port 4600
npm run dashboard   # in a second terminal: dashboard with live reload
```

```bash
npm test                   # unit and integration tests
npm run test:e2e           # browser tests; first run: npx playwright install chromium
npm run build              # production build of the dashboard
npm run evaluate           # queries the live OSV service
npm run evaluate:formula   # compares candidate risk formulas
```

## Documentation

- [Report contract](docs/contract.md)
- [Methodology, risk formula and limits](docs/methodology.md)
- [Evaluation](docs/evaluation.md)
- [PRD status](docs/prd-status.md)

## Layout

| Path | Contents |
| --- | --- |
| `packages/core` | Lockfile parser, OSV scanner, usage analyzer, risk engine, report |
| `packages/cli` | Command-line interface |
| `apps/server` | Local API, scan history and folder browsing |
| `apps/dashboard` | React dashboard |
| `fixtures` | Projects used by tests and the evaluation |
| `evaluation` | Ground truth, runners and results |
| `e2e` | Browser tests |
