import { describe, expect, test, vi } from "vitest";
import { fetchDefaultReport, parseReport } from "../src/lib/load-report.js";
import { buildGraph, MAX_GRAPH_NODES } from "../src/lib/graph.js";
import { createReportIndex } from "../src/lib/report-index.js";
import { createLargeReport, createReport } from "./helpers.js";

const respond = (body, { status = 200, type = "application/json" } = {}) =>
  vi.fn(async () => new Response(body, { status, headers: { "content-type": type } }));

describe("loading reports", () => {
  test("accepts a valid report", () => {
    expect(parseReport(JSON.stringify(createReport())).project.name).toBe("test-project");
  });

  test("explains invalid JSON and invalid reports", () => {
    expect(() => parseReport("{")).toThrow(/not valid JSON/);
    expect(() => parseReport('{"schemaVersion":"1.0"}')).toThrow(/schemaVersion must be/);
  });

  test("treats a missing default report as empty", async () => {
    expect(await fetchDefaultReport(respond("", { status: 404 }))).toBeNull();
    expect(await fetchDefaultReport(respond("<html>", { type: "text/html" }))).toBeNull();
  });

  test("reports server errors", async () => {
    await expect(fetchDefaultReport(respond("", { status: 500 }))).rejects.toThrow(/HTTP 500/);
  });
});

describe("buildGraph", () => {
  const build = (report, options) => buildGraph({ report, index: createReportIndex(report), ...options });

  test("shows vulnerable packages with the path that leads to them", () => {
    const { nodes, edges } = build(createReport(), { mode: "vulnerable" });

    expect(nodes.map(({ id }) => id).sort()).toEqual(["node_modules/app-lib", "node_modules/deep-lib"]);
    expect(edges).toHaveLength(1);
    expect(nodes.find(({ id }) => id.endsWith("deep-lib")).data.vulnerabilityCount).toBe(1);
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
