import { afterEach, describe, expect, test } from "vitest";
import { createSteps } from "../src/components/ScoreBreakdown.jsx";
import { parseRoute, reportUrl } from "../src/hooks/useRoute.js";
import { api, ServerUnavailableError } from "../src/lib/api.js";
import { buildGraph, MAX_GRAPH_NODES } from "../src/lib/graph.js";
import { compareScans, groupByProject } from "../src/lib/history.js";
import { parseReport } from "../src/lib/load-report.js";
import { createReportIndex, rankPackages } from "../src/lib/report-index.js";
import { createLargeReport, createReport, createScan } from "./helpers.js";

describe("report files", () => {
  test("accepts a valid report and explains invalid ones", () => {
    expect(parseReport(JSON.stringify(createReport())).project.name).toBe("test-project");
    expect(() => parseReport("{")).toThrow(/not valid JSON/);
    expect(() => parseReport('{"schemaVersion":"1.0"}')).toThrow(/schemaVersion must be/);
  });
});

describe("api", () => {
  const originalFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  test("recognizes a missing server", async () => {
    globalThis.fetch = async () => { throw new TypeError("Failed to fetch"); };
    await expect(api.listScans()).rejects.toThrow(ServerUnavailableError);

    globalThis.fetch = async () => new Response("<html>", { headers: { "content-type": "text/html" } });
    await expect(api.listScans()).rejects.toThrow(ServerUnavailableError);
  });

  test("passes on the server's message", async () => {
    globalThis.fetch = async () => Response.json({ success: false, data: null, error: "No lockfile" }, { status: 422 });
    await expect(api.startScan("/x")).rejects.toThrow("No lockfile");
  });

  test("rejects a damaged saved report", async () => {
    globalThis.fetch = async () => Response.json({ success: true, data: { schemaVersion: "2.0" }, error: null });
    await expect(api.getReport("x")).rejects.toThrow(/not a usable/);
  });
});

describe("routes", () => {
  test("round-trips ids that contain slashes", () => {
    const item = "GHSA-1:node_modules/@a/b";
    expect(parseRoute(reportUrl("s1", "findings", item))).toEqual({ page: "report", scanId: "s1", view: "findings", item, level: null });
  });

  test("reads the level and falls back to home", () => {
    expect(parseRoute("#/report/s1/findings?level=HIGH").level).toBe("HIGH");
    expect(parseRoute("").page).toBe("home");
    expect(parseRoute("#/report/%E0%A4%A").page).toBe("home");
  });
});

describe("history", () => {
  const report = createReport();

  test("groups scans by folder with the newest first", () => {
    const scans = [createScan("new", report), createScan("other", report, { projectPath: "/b" }), createScan("old", report)];
    expect(groupByProject(scans).map(({ path, latest, scans: items }) => [path, latest.id, items.length])).toEqual([
      ["/work/test-project", "new", 2],
      ["/b", "other", 1],
    ]);
  });

  test("lists new and resolved findings", () => {
    const changes = compareScans(createScan("b", report, { findingIds: ["1", "3"] }), createScan("a", report, { findingIds: ["1", "2"] }));
    expect(changes).toEqual({ added: ["3"], resolved: ["2"] });
  });

  test("does not compare incomplete scans", () => {
    const failed = createScan("a", report, { summary: { ...report.summary, vulnerabilityScanStatus: "partial" } });
    expect(compareScans(createScan("b", report), failed)).toBeNull();
    expect(compareScans(createScan("b", report), undefined)).toBeNull();
  });
});

test("score steps start where the previous one ended and finish at the score", () => {
  const [finding] = createReport().findings;
  const steps = createSteps(finding);

  expect(steps[0]).toMatchObject({ from: 0, to: finding.baseScore });
  steps.slice(1).forEach((step, position) => expect(step.from).toBe(steps[position].to));
  expect(steps.at(-1).to).toBe(finding.riskScore);
});

test("packages are ranked by their most urgent finding", () => {
  const report = createReport();
  expect(rankPackages(report, createReportIndex(report)).map(({ dependency, topScore }) => [dependency.name, topScore])).toEqual([["deep-lib", 70]]);
});

describe("buildGraph", () => {
  const build = (report, options) => buildGraph({ report, index: createReportIndex(report), ...options });

  test("shows vulnerable packages with the path that leads to them", () => {
    const { nodes, edges } = build(createReport(), { mode: "vulnerable" });

    expect(nodes.map(({ id }) => id).sort()).toEqual(["node_modules/app-lib", "node_modules/deep-lib"]);
    expect(edges).toHaveLength(1);
    expect(nodes.find(({ id }) => id.endsWith("deep-lib")).data.findingCount).toBe(1);
  });

  test("shows and searches all packages", () => {
    expect(build(createReport(), { mode: "all" }).nodes).toHaveLength(3);
    expect(build(createReport(), { mode: "all", query: "quiet" }).nodes).toHaveLength(1);
  });

  test("limits large graphs and says how many packages are hidden", () => {
    const { nodes, hiddenCount } = build(createLargeReport(MAX_GRAPH_NODES + 25), { mode: "all" });

    expect(nodes).toHaveLength(MAX_GRAPH_NODES);
    expect(hiddenCount).toBe(25);
  });
});
