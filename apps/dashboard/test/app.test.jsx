import { afterEach, describe, expect, test, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App } from "../src/App.jsx";
import { ErrorBoundary } from "../src/components/ErrorBoundary.jsx";
import { PackageDetails } from "../src/views/Graph.jsx";
import { createReportIndex } from "../src/lib/report-index.js";
import { createReport } from "./helpers.js";

afterEach(cleanup);

async function openReport(report, view) {
  const loadDefault = async () => report;
  render(<App loadDefault={loadDefault} />);
  await screen.findByRole("heading", { level: 1 });
  if (view) await userEvent.click(screen.getByRole("button", { name: view }));
}

describe("report states", () => {
  test("shows loading, then the empty state", async () => {
    const loadDefault = async () => null;
    render(<App loadDefault={loadDefault} />);

    expect(screen.getByText("Loading report...")).toBeTruthy();
    expect(await screen.findByText("No report loaded")).toBeTruthy();
  });

  test("opens a report file and explains a bad one", async () => {
    const loadDefault = async () => null;
    render(<App loadDefault={loadDefault} />);
    await screen.findByText("No report loaded");
    const input = screen.getByLabelText("Open report");

    await userEvent.upload(input, new File(["nope"], "bad.json", { type: "application/json" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/not valid JSON/);

    await userEvent.upload(input, new File([JSON.stringify(createReport())], "ok.json", { type: "application/json" }));
    expect((await screen.findByRole("heading", { level: 1 })).textContent).toMatch(/test-project/);
  });

  test("never shows zero vulnerabilities when the lookup failed", async () => {
    await openReport(createReport({
      vulnerabilities: [],
      vulnerabilityScan: { status: "failed", scannedCount: 0, errors: [{ message: "OSV returned HTTP 503" }] },
    }));

    expect(screen.getByRole("alert").textContent).toMatch(/not checked.*HTTP 503/s);
    expect(screen.getAllByText("Not checked")).toHaveLength(2);
  });

  test("warns about partial results", async () => {
    await openReport(createReport({
      vulnerabilityScan: { status: "partial", scannedCount: 2, errors: [{ message: "timed out" }] },
      usageScan: { status: "partial", warnings: [{ file: "bad.js", message: "Cannot be analyzed" }] },
    }));

    expect(screen.getByText(/2 of 3 package versions were checked/)).toBeTruthy();
    expect(screen.getByText(/bad\.js/)).toBeTruthy();
  });
});

describe("views", () => {
  test("overview counts match the report", async () => {
    const report = createReport();
    await openReport(report);

    const stat = (label) => within(screen.getByText(label, { selector: "dt" }).parentElement);
    expect(stat("Dependencies").getByText(String(report.summary.dependencyCount))).toBeTruthy();
    expect(stat("Vulnerabilities").getByText(String(report.summary.vulnerabilityCount))).toBeTruthy();
  });

  test("findings show the points behind the score and can be filtered", async () => {
    await openReport(createReport(), "Findings");

    expect(screen.getByText("Starting score for HIGH severity")).toBeTruthy();
    expect(screen.getByText("Transitive dependency")).toBeTruthy();
    await userEvent.selectOptions(screen.getByLabelText("Level"), "LOW");
    expect(screen.getByText("No findings to show.")).toBeTruthy();
  });

  test("vulnerabilities link only to web addresses", async () => {
    await openReport(createReport(), "Vulnerabilities");

    expect(screen.getByText("CVE-0000-0001")).toBeTruthy();
    expect(screen.getByText("https://example.com/a").closest("a")).toBeTruthy();
    expect(screen.getByText("javascript:alert(1)").closest("a")).toBeNull();
  });

  test("dependencies show paths and can be filtered", async () => {
    await openReport(createReport(), "Dependencies");

    expect(screen.getByText("app-lib@1.0.0 → deep-lib@1.0.0")).toBeTruthy();
    await userEvent.selectOptions(screen.getByLabelText("Type"), "transitive");
    expect(screen.getByText("Dependencies (1 of 3)")).toBeTruthy();
  });

  test("graph details show usage evidence and findings", () => {
    const index = createReportIndex(createReport());
    render(<PackageDetails dependency={index.getDependency("node_modules/app-lib")} index={index} />);

    expect(screen.getByText("src/index.js:3 (import)")).toBeTruthy();
    expect(screen.getByText("Findings (0)")).toBeTruthy();
  });

  test("graph view renders", async () => {
    await openReport(createReport(), "Graph");

    expect(screen.getByText("No package selected.")).toBeTruthy();
  });
});

describe("results that were not checked", () => {
  const failed = () =>
    createReport({ vulnerabilities: [], vulnerabilityScan: { status: "failed", scannedCount: 0, errors: [{ message: "down" }] } });

  test.each(["Findings", "Vulnerabilities", "Graph"])("%s says so instead of looking clean", async (view) => {
    await openReport(failed(), view);

    expect(screen.getByText("Vulnerabilities were not checked.")).toBeTruthy();
  });

  test("dependencies mark each unchecked package", async () => {
    await openReport(
      createReport({ vulnerabilityScan: { status: "partial", scannedCount: 2, errors: [{ message: "x", packages: ["quiet-lib@1.0.0"] }] } }),
      "Dependencies"
    );

    expect(screen.getAllByText("Not checked")).toHaveLength(1);
  });
});

test("the same file can be opened again", async () => {
  const loadDefault = async () => null;
  render(<App loadDefault={loadDefault} />);
  const input = screen.getByLabelText("Open report");

  await userEvent.upload(input, new File([JSON.stringify(createReport())], "r.json", { type: "application/json" }));
  await screen.findByRole("heading", { level: 1 });

  expect(input.value).toBe("");
});

test("an unexpected display error shows a message", () => {
  const Broken = () => { throw new Error("boom"); };
  const logged = vi.spyOn(console, "error").mockImplementation(() => {});

  render(<ErrorBoundary><Broken /></ErrorBoundary>);

  expect(screen.getByRole("alert").textContent).toMatch(/could not be displayed/);
  logged.mockRestore();
});
