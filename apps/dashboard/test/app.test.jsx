import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App } from "../src/App.jsx";
import { ErrorBoundary } from "../src/components/ErrorBoundary.jsx";
import { createReport, createScan, mockServer } from "./helpers.js";

const originalFetch = globalThis.fetch;

beforeEach(() => {
  window.location.hash = "";
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  globalThis.fetch = originalFetch;
});

async function openReport(report, view = "overview") {
  const calls = mockServer({ "GET /scans": [createScan("s1", report)], "GET /scans/s1": report });
  window.location.hash = `#/report/s1/${view}`;
  render(<App />);
  await screen.findByRole("heading", { level: 1, name: /test-project/ });
  return calls;
}

describe("home", () => {
  test("welcomes new users", async () => {
    mockServer({ "GET /scans": [] });
    render(<App />);

    expect(await screen.findByRole("button", { name: "Scan a project" })).toBeTruthy();
  });

  test("lists scanned projects", async () => {
    mockServer({ "GET /scans": [createScan("s1", createReport())] });
    render(<App />);

    expect(await screen.findByText("1 finding, 3 packages")).toBeTruthy();
  });

  test("explains that the server is not running", async () => {
    globalThis.fetch = async () => { throw new TypeError("Failed to fetch"); };
    render(<App />);

    expect(await screen.findByText("The SupplyGuard server is not running")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Scan a project" }).disabled).toBe(true);
  });
});

describe("scanning", () => {
  const folder = { path: "/work", parent: "/", isProject: false, folders: [{ name: "app", path: "/work/app", isProject: true }] };
  const appFolder = { path: "/work/app", parent: "/work", isProject: true, folders: [] };

  async function chooseAppFolder() {
    render(<App />);
    await userEvent.click(await screen.findByRole("button", { name: "Scan a project" }));
    await userEvent.click(await screen.findByRole("button", { name: /app/ }));
    await waitFor(() => expect(screen.getByLabelText("Project folder").value).toBe("/work/app"));
    await userEvent.click(screen.getByRole("button", { name: "Start scan" }));
  }

  test("scans a chosen folder and opens the result", async () => {
    const report = createReport();
    const calls = mockServer({
      "GET /scans": [], "GET /folders": folder, "GET /folders?path=/work/app": appFolder,
      "POST /scans": { meta: createScan("s1", report), report, saveError: null }, "GET /scans/s1": report,
    });

    await chooseAppFolder();

    expect(await screen.findByRole("heading", { level: 1, name: /test-project/ })).toBeTruthy();
    expect(calls.find(({ key }) => key === "POST /scans").body).toEqual({ path: "/work/app" });
  });

  test("shows why a scan failed", async () => {
    mockServer({
      "GET /scans": [], "GET /folders": folder, "GET /folders?path=/work/app": appFolder,
      "POST /scans": () => { throw new Error("package-lock.json was not found in the project"); },
    });

    await chooseAppFolder();

    expect((await screen.findByRole("alert")).textContent).toMatch(/package-lock\.json was not found/);
  });

  test("shows an unsaved result with a warning", async () => {
    mockServer({
      "GET /scans": [], "GET /folders": folder, "GET /folders?path=/work/app": appFolder,
      "POST /scans": { meta: null, report: createReport(), saveError: "This scan could not be saved to history" },
    });

    await chooseAppFolder();

    expect(await screen.findByText(/not in history/)).toBeTruthy();
    expect(screen.getByText("Scan finished, but not saved")).toBeTruthy();
  });
});

describe("report files", () => {
  const upload = (text) =>
    userEvent.upload(screen.getByLabelText("Report file"), new File([text], "r.json", { type: "application/json" }));

  test("opens a file, explains a bad one, and can open the same file again", async () => {
    mockServer({ "GET /scans": [] });
    render(<App />);

    await upload("nope");
    expect((await screen.findByRole("alert")).textContent).toMatch(/not valid JSON/);

    await upload(JSON.stringify(createReport()));
    expect(await screen.findByRole("heading", { level: 1, name: /test-project/ })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByLabelText("Report file").value).toBe("");
  });
});

describe("overview", () => {
  test("says where to start and links to the finding", async () => {
    await openReport(createReport());

    expect(screen.getByRole("heading", { name: "Start with deep-lib" })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: /Score 70: 1 finding/ }));
    expect(window.location.hash).toBe("#/report/s1/findings?level=HIGH");
  });

  test("only calls a project clean when everything was checked", async () => {
    await openReport(createReport({ vulnerabilities: [] }));
    expect(screen.getByRole("heading", { name: "No known vulnerabilities" })).toBeTruthy();
    cleanup();

    await openReport(createReport({ vulnerabilities: [], vulnerabilityScan: { status: "partial", scannedCount: 2 } }));
    expect(screen.getByRole("heading", { name: "No vulnerabilities found so far" })).toBeTruthy();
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

describe("a failed lookup never looks clean", () => {
  const failed = () =>
    createReport({ vulnerabilities: [], vulnerabilityScan: { status: "failed", scannedCount: 0, errors: [{ message: "OSV returned HTTP 503" }] } });

  test("overview", async () => {
    await openReport(failed());

    expect(screen.getByRole("alert").textContent).toMatch(/not checked.*HTTP 503/s);
    expect(screen.getByRole("heading", { name: "This project was not checked for vulnerabilities" })).toBeTruthy();
    expect(screen.queryByText("No known vulnerabilities")).toBeNull();
  });

  test.each(["findings", "vulnerabilities", "graph"])("%s", async (view) => {
    await openReport(failed(), view);
    expect(within(screen.getByRole("main")).getAllByText("Vulnerabilities were not checked").length).toBe(2);
  });

  test("project list", async () => {
    mockServer({ "GET /scans": [createScan("s1", failed())] });
    render(<App />);
    expect(await screen.findByText("Not checked, 3 packages")).toBeTruthy();
  });

  test("dependencies", async () => {
    await openReport(failed(), "dependencies");
    expect(screen.getAllByText("Not checked")).toHaveLength(3);
  });
});

describe("a partial lookup never looks clean", () => {
  const partial = () => createReport({ vulnerabilities: [], vulnerabilityScan: { status: "partial", scannedCount: 2 } });

  test("project list and history", async () => {
    await openReport(partial(), "history");
    expect(screen.getByText("0 findings, incomplete")).toBeTruthy();
    expect(within(screen.getByRole("navigation", { name: "Projects" })).getByText("0+")).toBeTruthy();
  });

  test.each(["findings", "vulnerabilities", "graph"])("%s", async (view) => {
    await openReport(partial(), view);
    expect(screen.getByText("Nothing found in the packages checked so far")).toBeTruthy();
  });
});

describe("scanning again", () => {
  function setup() {
    const report = createReport();
    let finish;
    const pending = new Promise((resolve, reject) => { finish = { resolve, reject }; });
    const other = createScan("other", report, { projectPath: "/work/other", projectName: "other" });
    mockServer({
      "GET /scans": [createScan("s1", report), other], "GET /scans/s1": report, "GET /scans/other": report, "GET /scans/s2": report,
      "POST /scans": () => pending,
    });
    window.location.hash = "#/report/s1/overview";
    render(<App />);
    return { finish, result: { meta: createScan("s2", report), report, saveError: null } };
  }

  test("opens the new result", async () => {
    const { finish, result } = setup();
    await userEvent.click(await screen.findByRole("button", { name: "Scan again" }));
    expect(screen.getByRole("button", { name: "Scanning..." }).disabled).toBe(true);
    finish.resolve(result);
    await waitFor(() => expect(window.location.hash).toBe("#/report/s2/overview"));
  });

  test("does not pull the user away from another report", async () => {
    const { finish, result } = setup();
    await userEvent.click(await screen.findByRole("button", { name: "Scan again" }));
    await userEvent.click(screen.getByRole("link", { name: /^other/ }));
    finish.resolve(result);

    const openResult = await screen.findByRole("button", { name: "Open result" });
    expect(window.location.hash).toContain("/other/");
    await userEvent.click(openResult);
    expect(window.location.hash).toBe("#/report/s2/overview");
  });

  test("reports a failure even after moving to another report", async () => {
    const { finish } = setup();
    await userEvent.click(await screen.findByRole("button", { name: "Scan again" }));
    await userEvent.click(screen.getByRole("link", { name: /^other/ }));
    finish.reject(new Error("Lockfile is gone"));
    expect((await screen.findByRole("alert")).textContent).toMatch(/Lockfile is gone/);
  });
});

test("a slow folder list does not replace a typed path", async () => {
  let finish;
  mockServer({ "GET /scans": [], "GET /folders": () => new Promise((resolve) => { finish = resolve; }) });
  render(<App />);
  await userEvent.click(await screen.findByRole("button", { name: "Scan a project" }));
  await userEvent.type(screen.getByLabelText("Project folder"), "/typed");
  finish({ path: "/home", parent: "/", isProject: false, folders: [] });

  expect(await screen.findByText("No folders here.")).toBeTruthy();
  expect(screen.getByLabelText("Project folder").value).toBe("/typed");
});

describe("findings", () => {
  test("explain the score, path, usage and fix", async () => {
    await openReport(createReport(), "findings");

    const table = screen.getByRole("table", { name: "How the priority score adds up" });
    expect(within(table).getAllByRole("row").map((row) => row.textContent)).toEqual([
      "OSV severity: high75", "Transitive dependency\u22125", "Source usage could not be established0", "Priority score70",
    ]);
    expect(screen.getByText("app-lib@1.0.0")).toBeTruthy();
    expect(screen.getByText("1.0.1")).toBeTruthy();
  });

  test("link only to web addresses", async () => {
    await openReport(createReport(), "findings");

    expect(screen.getByText("example.com/a").closest("a").getAttribute("href")).toBe("https://example.com/a");
    expect(screen.getByText("javascript:alert(1)").closest("a")).toBeNull();
  });

  test("can be searched by CVE and filtered", async () => {
    await openReport(createReport(), "findings");

    await userEvent.type(screen.getByLabelText("Search findings"), "cve-0000-0001");
    expect(screen.getByText("1 of 1, most urgent first")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: /Low/ }));
    expect(screen.getByText("No findings match")).toBeTruthy();
  });
});

describe("dependencies", () => {
  test("put vulnerable packages first, and sort and filter", async () => {
    await openReport(createReport(), "dependencies");
    const getFirstPackage = () => within(screen.getAllByRole("row")[1]).getAllByRole("cell")[0].textContent;

    expect(getFirstPackage()).toBe("deep-lib@1.0.0");
    await userEvent.click(screen.getByRole("button", { name: "Package" }));
    expect(getFirstPackage()).toBe("app-lib@1.0.0");
    await userEvent.selectOptions(screen.getByLabelText("Type"), "transitive");
    expect(screen.getByText("1 package")).toBeTruthy();
  });

  test("open details with usage evidence", async () => {
    await openReport(createReport(), "dependencies");

    await userEvent.click(screen.getByRole("link", { name: "app-lib@1.0.0" }));

    const details = await screen.findByRole("dialog", { name: "Details for app-lib@1.0.0" });
    expect(within(details).getByText("src/index.js:3")).toBeTruthy();
  });

  test("mark packages that were not checked", async () => {
    await openReport(
      createReport({ vulnerabilityScan: { status: "partial", scannedCount: 2, errors: [{ message: "x", packages: ["quiet-lib@1.0.0"] }] } }),
      "dependencies"
    );
    expect(screen.getAllByText("Not checked")).toHaveLength(1);
  });
});

test("graph shows details for the package in the address", async () => {
  await openReport(createReport(), `graph/${encodeURIComponent("node_modules/deep-lib")}`);

  expect(within(screen.getByLabelText("Selected package")).getByRole("heading", { name: "deep-lib@1.0.0" })).toBeTruthy();
});

describe("history", () => {
  const setup = () => {
    const report = createReport();
    const scans = [createScan("s2", report), createScan("s1", report, { findingIds: ["gone"] })];
    const calls = mockServer({ "GET /scans": () => scans, "GET /scans/s1": report, "GET /scans/s2": report, "DELETE /scans/s1": null });
    window.location.hash = "#/report/s2/history";
    render(<App />);
    return calls;
  };

  test("shows what changed", async () => {
    setup();
    expect(await screen.findByText("1 new, 1 resolved")).toBeTruthy();
    expect(screen.getByText("First scan")).toBeTruthy();
  });

  test("deletes a scan only after confirming", async () => {
    const calls = setup();
    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    const [, deleteOldest] = await screen.findAllByRole("button", { name: /Delete scan/ });

    await userEvent.click(deleteOldest);
    expect(calls.some(({ key }) => key.startsWith("DELETE"))).toBe(false);
    await userEvent.click(deleteOldest);

    await waitFor(() => expect(calls.some(({ key }) => key === "DELETE /scans/s1")).toBe(true));
    confirm.mockRestore();
  });
});

test("theme can be changed and is remembered", async () => {
  mockServer({ "GET /scans": [] });
  render(<App />);

  await userEvent.click(screen.getByRole("button", { name: "Dark theme" }));

  expect(document.documentElement.dataset.theme).toBe("dark");
  expect(localStorage.getItem("supplyguard-theme")).toBe("dark");
});

test("an unexpected display error shows a message", () => {
  const Broken = () => { throw new Error("boom"); };
  const logged = vi.spyOn(console, "error").mockImplementation(() => {});

  render(<ErrorBoundary><Broken /></ErrorBoundary>);

  expect(screen.getByRole("alert").textContent).toMatch(/could not be displayed/);
  logged.mockRestore();
});
