import { useEffect, useMemo, useState } from "react";
import { Notice } from "./components/ui.jsx";
import { ErrorBoundary } from "./components/ErrorBoundary.jsx";
import { ScanNotices } from "./components/ScanNotices.jsx";
import { fetchDefaultReport, parseReport } from "./lib/load-report.js";
import { createReportIndex } from "./lib/report-index.js";
import { Dependencies } from "./views/Dependencies.jsx";
import { Findings } from "./views/Findings.jsx";
import { Graph } from "./views/Graph.jsx";
import { Overview } from "./views/Overview.jsx";
import { Vulnerabilities } from "./views/Vulnerabilities.jsx";

const VIEWS = [
  ["Overview", Overview],
  ["Findings", Findings],
  ["Vulnerabilities", Vulnerabilities],
  ["Dependencies", Dependencies],
  ["Graph", Graph],
];

function ReportPicker({ onOpen }) {
  const handleChange = async (event) => {
    const [file] = event.target.files;
    // Without this, choosing the same file again would not trigger a change event.
    event.target.value = "";
    if (file) onOpen(() => file.text().then(parseReport));
  };
  return (
    <label className="cursor-pointer rounded border border-slate-300 bg-white px-3 py-1.5 text-sm focus-within:ring-2 focus-within:ring-blue-500">
      Open report
      <input type="file" accept=".json,application/json" onChange={handleChange} className="sr-only" />
    </label>
  );
}

function EmptyState() {
  return (
    <div className="rounded-lg border border-dashed border-slate-300 p-8 text-sm">
      <p className="font-semibold">No report loaded</p>
      <p>Create one, then open it here:</p>
      <pre className="mt-2 overflow-x-auto rounded bg-slate-100 p-2">npm run scan -- path/to/project --out report.json</pre>
    </div>
  );
}

function ReportView({ report }) {
  const [activeView, setActiveView] = useState(VIEWS[0][0]);
  const index = useMemo(() => createReportIndex(report), [report]);
  const [, View] = VIEWS.find(([name]) => name === activeView);
  const { project } = report;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">{project.name ?? "Unnamed project"} {project.version}</h1>
        <p className="text-sm text-slate-600">
          Saved scan from <time dateTime={project.scannedAt}>{new Date(project.scannedAt).toLocaleString()}</time>
        </p>
      </div>
      <ScanNotices report={report} />
      <nav aria-label="Report sections" className="flex flex-wrap gap-1 border-b border-slate-300">
        {VIEWS.map(([name]) => (
          <button
            key={name}
            type="button"
            aria-current={name === activeView ? "page" : undefined}
            onClick={() => setActiveView(name)}
            className={`px-3 py-2 text-sm ${name === activeView ? "border-b-2 border-blue-700 font-semibold" : "text-slate-600"}`}
          >
            {name}
          </button>
        ))}
      </nav>
      <View report={report} index={index} />
    </div>
  );
}

export function App({ loadDefault = fetchDefaultReport }) {
  const [state, setState] = useState({ status: "loading" });

  const load = async (getReport) => {
    setState({ status: "loading" });
    try {
      const report = await getReport();
      setState(report ? { status: "ready", report } : { status: "empty" });
    } catch (error) {
      setState({ status: "error", message: error.message });
    }
  };

  useEffect(() => {
    load(loadDefault);
  }, [loadDefault]);

  return (
    <div className="mx-auto max-w-7xl p-4">
      <header className="mb-4 flex items-center justify-between">
        <span className="text-lg font-bold">SupplyGuard</span>
        <ReportPicker onOpen={load} />
      </header>
      <main>
        {state.status === "loading" && <p role="status">Loading report...</p>}
        {state.status === "empty" && <EmptyState />}
        {state.status === "error" && <Notice tone="error" title="The report could not be opened"><p>{state.message}</p></Notice>}
        {state.status === "ready" && <ErrorBoundary><ReportView report={state.report} /></ErrorBoundary>}
      </main>
    </div>
  );
}
