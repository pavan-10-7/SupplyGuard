import { execFile } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import { isDeepStrictEqual, promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { scan, validateReport } from "@supplyguard/core";
import { evaluateGraph, evaluatePrioritization, evaluateUsage } from "./lib/metrics.js";
import { toMarkdown } from "./lib/markdown.js";

const RUNS = 3;
const FIXTURES = ["basic-app", "vulnerable-app", "clean-app", "usage-app", "scoped-app", "multi-version-app"];

const execFileAsync = promisify(execFile);
const toPath = (relative) => fileURLToPath(new URL(relative, import.meta.url));

async function runCommand(command, args, cwd = toPath("..")) {
  const { stdout } = await execFileAsync(command, args, { cwd, maxBuffer: 50 * 1024 * 1024 });
  return stdout.trim();
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

async function evaluateFixture(id, truth) {
  const path = toPath(`../fixtures/${id}`);
  const reports = [];
  for (let run = 0; run < RUNS; run += 1) reports.push(await scan(path));

  const [report] = reports;
  const problems = validateReport(report);
  if (problems.length > 0) throw new Error(`${id}: invalid report: ${problems.join("; ")}`);

  const npmNodes = JSON.parse(await runCommand("npm", ["query", "*", "--package-lock-only"], path));
  const { errors, ...osv } = report.vulnerabilityScan;

  return {
    id,
    scannedAt: report.project.scannedAt,
    lockfileVersion: report.project.lockfileVersion,
    dependencyCount: report.summary.dependencyCount,
    directCount: report.dependencies.filter(({ direct }) => direct).length,
    graph: evaluateGraph(report, npmNodes.map(({ location, edgesOut, to }) => ({ location, to: to ?? edgesOut ?? [] }))),
    osv: { ...osv, errors },
    vulnerabilities: report.vulnerabilities.map(({ id: vulnerabilityId, dependencyId, version, severity, severitySource }) => ({
      vulnerabilityId, dependencyId, version, severity, severitySource,
    })),
    filesAnalyzed: report.usageScan.filesAnalyzed,
    filesSkipped: report.usageScan.filesSkipped,
    usage: truth ? evaluateUsage(report, truth) : null,
    prioritization: evaluatePrioritization(report.findings),
    findings: report.findings.map(({ findingId, severity, baseScore, riskScore, riskLevel }) => ({
      findingId, severity, baseScore, riskScore, riskLevel,
    })),
    timings: Object.fromEntries(
      Object.keys(report.timings).map((name) => [name, median(reports.map(({ timings }) => timings[name]))])
    ),
    isDeterministic: reports.every(({ findings }) => isDeepStrictEqual(findings, report.findings)),
    riskFormulaVersion: report.riskFormulaVersion,
  };
}

const groundTruth = JSON.parse(await readFile(toPath("ground-truth.json"), "utf8"));
const experiments = [];
for (const id of FIXTURES) {
  console.log(`Evaluating ${id}...`);
  experiments.push(await evaluateFixture(id, groundTruth.fixtures[id]));
}

const changes = await runCommand("git", ["status", "--porcelain", "--", "packages", "fixtures", "evaluation/lib", "evaluation/run.js", "evaluation/ground-truth.json"]);
const results = {
  environment: {
    "Date (UTC)": new Date().toISOString(),
    Commit: `${await runCommand("git", ["rev-parse", "HEAD"])}${changes ? " (with uncommitted changes)" : ""}`,
    "Node.js": process.version,
    npm: await runCommand("npm", ["--version"]),
    System: `${os.type()} ${os.release()} ${os.arch()}`,
    "Risk formula": experiments[0].riskFormulaVersion,
  },
  runs: RUNS,
  experiments,
};

await mkdir(toPath("results"), { recursive: true });
await writeFile(toPath("results/results.json"), `${JSON.stringify(results, null, 2)}\n`);
await writeFile(toPath("results/RESULTS.md"), toMarkdown(results));
console.log("Wrote evaluation/results/RESULTS.md and results.json");
